-- Contagem diária de aberturas de página, sem dados pessoais.
CREATE TABLE daily_opens (
  day TEXT PRIMARY KEY,
  opens INTEGER NOT NULL DEFAULT 0
);
