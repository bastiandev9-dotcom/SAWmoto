exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT users_username_normalized CHECK (username = lower(username)),
      CONSTRAINT users_username_not_blank CHECK (char_length(btrim(username)) > 0),
      CONSTRAINT users_role_valid CHECK (role IN ('admin', 'user', 'viewer'))
    )
  `);

  pgm.sql(`
    CREATE TABLE auth_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash CHAR(64) NOT NULL UNIQUE,
      csrf_hash CHAR(64) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ,
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ip TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  pgm.sql(`
    CREATE TABLE audit_logs (
      id BIGSERIAL PRIMARY KEY,
      actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      before_data JSONB,
      after_data JSONB,
      ip TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  pgm.sql('ALTER TABLE motors ADD COLUMN motor_id UUID');
  pgm.sql('ALTER TABLE motors ADD COLUMN kode TEXT');
  pgm.sql('ALTER TABLE motors ADD COLUMN owner_id UUID REFERENCES users(id) ON DELETE CASCADE');
  pgm.sql('ALTER TABLE motors ADD COLUMN is_shared BOOLEAN');

  pgm.sql(`
    UPDATE motors
    SET motor_id = gen_random_uuid(),
        kode = id,
        is_shared = TRUE,
        owner_id = NULL
  `);

  pgm.sql('ALTER TABLE motors DROP CONSTRAINT motors_pkey');
  pgm.sql('ALTER TABLE motors ALTER COLUMN motor_id SET NOT NULL');
  pgm.sql('ALTER TABLE motors ALTER COLUMN kode SET NOT NULL');
  pgm.sql('ALTER TABLE motors ALTER COLUMN is_shared SET NOT NULL');
  pgm.sql('ALTER TABLE motors ADD PRIMARY KEY (motor_id)');
  pgm.sql('ALTER TABLE motors DROP COLUMN id');

  pgm.sql(`
    ALTER TABLE motors
    ADD CONSTRAINT motors_scope_valid CHECK (
      (is_shared = TRUE AND owner_id IS NULL)
      OR (is_shared = FALSE AND owner_id IS NOT NULL)
    )
  `);

  pgm.sql('CREATE UNIQUE INDEX motors_shared_kode_uq ON motors (kode) WHERE is_shared');
  pgm.sql('CREATE UNIQUE INDEX motors_owner_kode_uq ON motors (owner_id, kode) WHERE NOT is_shared');
  pgm.sql('CREATE INDEX motors_owner_id_idx ON motors (owner_id)');
  pgm.sql('CREATE INDEX auth_sessions_user_id_idx ON auth_sessions (user_id)');
  pgm.sql('CREATE INDEX auth_sessions_expires_at_idx ON auth_sessions (expires_at)');
  pgm.sql('CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_user_id)');
  pgm.sql('CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id)');
  pgm.sql('CREATE INDEX audit_logs_created_at_idx ON audit_logs (created_at DESC)');

  pgm.sql(`
    CREATE TRIGGER users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at()
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM motors WHERE is_shared = FALSE) THEN
        RAISE EXCEPTION 'Rollback ditolak karena masih ada motor pribadi';
      END IF;
    END;
    $$;
  `);

  pgm.sql('ALTER TABLE motors ADD COLUMN id TEXT');
  pgm.sql('UPDATE motors SET id = kode');
  pgm.sql('ALTER TABLE motors ALTER COLUMN id SET NOT NULL');
  pgm.sql('ALTER TABLE motors DROP CONSTRAINT motors_pkey');
  pgm.sql('ALTER TABLE motors ADD PRIMARY KEY (id)');
  pgm.sql('ALTER TABLE motors DROP COLUMN motor_id');
  pgm.sql('ALTER TABLE motors DROP COLUMN kode');
  pgm.sql('ALTER TABLE motors DROP COLUMN owner_id');
  pgm.sql('ALTER TABLE motors DROP COLUMN is_shared');
  pgm.sql('DROP TABLE audit_logs');
  pgm.sql('DROP TABLE auth_sessions');
  pgm.sql('DROP TABLE users');
};
