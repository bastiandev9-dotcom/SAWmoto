exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE password_reset_requests (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resolved_at TIMESTAMPTZ,
      resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
      ip TEXT,
      user_agent TEXT,
      CONSTRAINT password_reset_requests_status_valid CHECK (status IN ('pending', 'resolved', 'cancelled')),
      CONSTRAINT password_reset_requests_resolved_valid CHECK (
        (status = 'pending' AND resolved_at IS NULL)
        OR (status <> 'pending' AND resolved_at IS NOT NULL)
      )
    )
  `);

  pgm.sql("CREATE UNIQUE INDEX password_reset_requests_pending_uq ON password_reset_requests (user_id) WHERE status = 'pending'");
  pgm.sql('CREATE INDEX password_reset_requests_status_idx ON password_reset_requests (status, requested_at DESC)');
  pgm.sql('CREATE INDEX password_reset_requests_user_idx ON password_reset_requests (user_id)');
};

exports.down = (pgm) => {
  pgm.sql('DROP TABLE password_reset_requests');
};
