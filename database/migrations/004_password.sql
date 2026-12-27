-- Parola değişince artar; daha önce verilmiş oturum belirteçleri geçersiz olur.
ALTER TABLE app_user ADD COLUMN token_version integer NOT NULL DEFAULT 1 CHECK (token_version > 0);
