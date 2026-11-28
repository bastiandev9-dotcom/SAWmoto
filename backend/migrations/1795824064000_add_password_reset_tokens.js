exports.up = (pgm) => {
  pgm.sql('ALTER TABLE password_reset_requests ADD COLUMN token_hash CHAR(64)');
  pgm.sql('ALTER TABLE password_reset_requests ADD COLUMN expires_at TIMESTAMPTZ');
  pgm.sql('CREATE UNIQUE INDEX password_reset_requests_token_uq ON password_reset_requests (token_hash) WHERE token_hash IS NOT NULL');
};

exports.down = (pgm) => {
  pgm.sql('DROP INDEX password_reset_requests_token_uq');
  pgm.sql('ALTER TABLE password_reset_requests DROP COLUMN expires_at');
  pgm.sql('ALTER TABLE password_reset_requests DROP COLUMN token_hash');
};
