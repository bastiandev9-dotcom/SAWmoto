exports.up = (pgm) => {
  pgm.sql('ALTER TABLE password_reset_requests ADD COLUMN request_secret_hash CHAR(64)');
  pgm.sql('ALTER TABLE password_reset_requests ADD COLUMN approved_at TIMESTAMPTZ');
  pgm.sql(`
    CREATE UNIQUE INDEX password_reset_requests_secret_uq
    ON password_reset_requests (request_secret_hash)
    WHERE request_secret_hash IS NOT NULL
  `);
  pgm.sql(`
    UPDATE password_reset_requests
    SET status = 'cancelled', resolved_at = CURRENT_TIMESTAMP
    WHERE status = 'pending' AND request_secret_hash IS NULL
  `);
};

exports.down = (pgm) => {
  pgm.sql('DROP INDEX password_reset_requests_secret_uq');
  pgm.sql('ALTER TABLE password_reset_requests DROP COLUMN approved_at');
  pgm.sql('ALTER TABLE password_reset_requests DROP COLUMN request_secret_hash');
};
