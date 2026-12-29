import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve('radar-viagens-historico.json');
const SERPAPI_KEY = (process.env.SERPAPI_API_KEY || '').trim();
const AMADEUS_ID = (process.env.AMADEUS_CLIENT_ID || '').trim();
const AMADEUS_SECRET = (process.env.AMADEUS_CLIENT_SECRET || '').trim();
const AMADEUS_ENV = (process.env.AMADEUS_ENV || 'test').trim().toLowerCase();
const MAX_DEST = Math.max(1, Math.min(19, Number.parseInt(process.env.MAX_DESTINATIONS || '1', 10) || 1));

function nowBrtIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}:${map.second}-03:00`;
}

function todayBrtDate() {
  return nowBrtIso().slice(0, 10);
}

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function pickUpcoming(destinations) {
  const today = todayBrtDate();
  return destinations
    .map((dest) => {
      const win = Array.isArray(dest.dateWindow) && dest.dateWindow.length > 0
        ? dest.dateWindow.slice().sort()
        : (dest.matchDate ? [dest.matchDate.slice(0, 10)] : []);
      if (win.length === 0) return null;
      const firstDate = win[0];
      const lastDate = win[win.length - 1];
      if (lastDate < today) return null;
      return { dest, firstDate, lastDate };
    })
    .filter(Boolean)
    .sort((a, b) => a.firstDate.localeCompare(b.firstDate))
    .slice(0, MAX_DEST);
}

async function fetchSerpApiQuote(origin, destination, dateOut, dateIn) {
  const url = new URL('https://serpapi.com/search.json');
  url.searchParams.set('engine', 'google_flights');
  url.searchParams.set('departure_id', origin);
  url.searchParams.set('arrival_id', destination);
  url.searchParams.set('outbound_date', dateOut);
  url.searchParams.set('return_date', dateIn);
  url.searchParams.set('type', '1');
  url.searchParams.set('currency', 'BRL');
  url.searchParams.set('hl', 'pt');
  url.searchParams.set('gl', 'br');
  url.searchParams.set('api_key', SERPAPI_KEY);

  const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`SerpApi HTTP ${res.status}`);
  const data = await res.json();
  const candidates = [
    ...(Array.isArray(data.best_flights) ? data.best_flights : []),
    ...(Array.isArray(data.other_flights) ? data.other_flights : []),
  ].filter((f) => Number.isFinite(f.price) && f.price > 0);
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.price - b.price);
  const best = candidates[0];
  const carrier = best.flights?.[0]?.airline || 'Google Flights';
  const flightsUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${destination} from ${origin} on ${dateOut} through ${dateIn}`)}&hl=pt-BR&gl=BR&curr=BRL`;
  return {
    providerKey: 'google',
    sourceName: 'Google Flights (SerpApi)',
    price: Math.round(best.price),
    carrier,
    url: flightsUrl,
  };
}

let cachedAmadeusToken = null;
async function getAmadeusToken() {
  if (cachedAmadeusToken) return cachedAmadeusToken;
  const host = AMADEUS_ENV === 'production' ? 'https://api.amadeus.com' : 'https://test.api.amadeus.com';
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: AMADEUS_ID,
    client_secret: AMADEUS_SECRET,
  });
  const res = await fetch(`${host}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Amadeus OAuth HTTP ${res.status}`);
  const data = await res.json();
  cachedAmadeusToken = { host, token: data.access_token };
  return cachedAmadeusToken;
}

async function fetchAmadeusQuote(origin, destination, dateOut, dateIn) {
  const { host, token } = await getAmadeusToken();
  const url = new URL(`${host}/v2/shopping/flight-offers`);
  url.searchParams.set('originLocationCode', origin);
  url.searchParams.set('destinationLocationCode', destination);
  url.searchParams.set('departureDate', dateOut);
  url.searchParams.set('returnDate', dateIn);
  url.searchParams.set('adults', '1');
  url.searchParams.set('currencyCode', 'BRL');
  url.searchParams.set('max', '3');

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`Amadeus offers HTTP ${res.status}`);
  const data = await res.json();
  const offers = (Array.isArray(data.data) ? data.data : [])
    .map((o) => ({ total: Number.parseFloat(o.price?.grandTotal || o.price?.total || ''), carrier: o.validatingAirlineCodes?.[0] || 'Amadeus' }))
    .filter((o) => Number.isFinite(o.total) && o.total > 0)
    .sort((a, b) => a.total - b.total);
  if (offers.length === 0) return null;
  const best = offers[0];
  const flightsUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${destination} from ${origin} on ${dateOut} through ${dateIn}`)}&hl=pt-BR&gl=BR&curr=BRL`;
  return {
    providerKey: 'amadeus',
    sourceName: `Amadeus (${AMADEUS_ENV})`,
    price: Math.round(best.total),
    carrier: best.carrier,
    url: flightsUrl,
  };
}

async function main() {
  const useSerpApi = Boolean(SERPAPI_KEY);
  const useAmadeus = Boolean(AMADEUS_ID && AMADEUS_SECRET);

  if (!useSerpApi && !useAmadeus) {
    console.log('Nenhuma chave de API configurada (SERPAPI_API_KEY ou AMADEUS_CLIENT_ID/AMADEUS_CLIENT_SECRET).');
    console.log('Nenhuma alteração feita em radar-viagens-historico.json (zero preços inventados).');
    return;
  }

  const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const origin = data.origin || 'BEL';
  const targets = pickUpcoming(Array.isArray(data.destinations) ? data.destinations : []);
  if (targets.length === 0) {
    console.log('Nenhum jogo futuro com data/janela encontrada em radar-viagens-historico.json.');
    return;
  }

  const checkedAt = nowBrtIso();
  let updatedCount = 0;

  for (const { dest, firstDate, lastDate } of targets) {
    const dateOut = shiftIsoDate(firstDate, -1);
    const dateIn = shiftIsoDate(lastDate, 1);
    const iata = dest.primaryIata;
    console.log(`Consultando ${dest.team} (${origin}->${iata}, ${dateOut} a ${dateIn})...`);

    const collected = [];
    if (useSerpApi) {
      try {
        const q = await fetchSerpApiQuote(origin, iata, dateOut, dateIn);
        if (q) collected.push(q);
      } catch (err) {
        console.warn(`Falha SerpApi ${dest.team} (${iata}): ${err.message}`);
      }
    }
    if (useAmadeus) {
      try {
        const q = await fetchAmadeusQuote(origin, iata, dateOut, dateIn);
        if (q) collected.push(q);
      } catch (err) {
        console.warn(`Falha Amadeus ${dest.team} (${iata}): ${err.message}`);
      }
    }

    if (collected.length === 0) {
      console.log(`Sem tarifas retornadas para ${dest.team} (${iata}).`);
      continue;
    }

    dest.quotesBySource = dest.quotesBySource && typeof dest.quotesBySource === 'object' ? dest.quotesBySource : {};
    for (const quote of collected) {
      const prev = dest.quotesBySource[quote.providerKey];
      const changed = !prev || prev.price !== quote.price || prev.dateOut !== dateOut || prev.dateIn !== dateIn;

      dest.quotesBySource[quote.providerKey] = {
        source: quote.sourceName,
        price: quote.price,
        currency: 'BRL',
        carrier: quote.carrier,
        dateOut,
        dateIn,
        checkedAt,
        url: quote.url,
      };

      if (changed) {
        dest.history = Array.isArray(dest.history) ? dest.history : [];
        dest.history.push({
          checkedAt,
          provider: quote.providerKey,
          price: quote.price,
          carrier: quote.carrier,
          dateOut,
          dateIn,
        });
        updatedCount += 1;
      }
      console.log(`OK ${dest.team} (${iata}): R$ ${quote.price} (${quote.sourceName}, ${quote.carrier})`);
    }

    const allPrices = Object.values(dest.quotesBySource)
      .map((q) => Number(q?.price))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (allPrices.length > 0) {
      dest.lastSeenLivePrice = Math.min(...allPrices);
    }
  }

  if (updatedCount > 0) {
    data.lastCheckedAt = checkedAt;
    fs.writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    console.log(`radar-viagens-historico.json atualizado (${updatedCount} mudança(s)).`);
  } else {
    console.log('Nenhuma mudança de preço detectada; arquivo preservado sem commit desnecessário.');
  }
}

main().catch((err) => {
  console.error('Erro no sync_radar_viagens:', err);
  process.exit(1);
});
