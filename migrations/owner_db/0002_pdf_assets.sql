CREATE TABLE IF NOT EXISTS kc_pdf_assets (
  asset TEXT NOT NULL,
  digest TEXT NOT NULL,
  part INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (asset, digest, part)
);
