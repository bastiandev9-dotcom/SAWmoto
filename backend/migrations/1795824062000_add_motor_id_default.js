exports.up = (pgm) => {
  pgm.sql('ALTER TABLE motors ALTER COLUMN motor_id SET DEFAULT gen_random_uuid()');
};

exports.down = (pgm) => {
  pgm.sql('ALTER TABLE motors ALTER COLUMN motor_id DROP DEFAULT');
};
