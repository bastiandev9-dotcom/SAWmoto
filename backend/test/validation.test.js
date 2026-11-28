const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateMotorInput,
  validateKriteriaInput,
  validateCriteriaRelationship,
  validateSawIds,
  validateBobotOverride,
} = require('../lib/validation');

const motor = {
  kode: 'A01',
  nama: 'Vario',
  tipe: 'Matic',
  harga: 10000000,
  tangki: 5.5,
  cc: 125,
};

test('validasi motor valid dan trim string', () => {
  assert.deepStrictEqual(validateMotorInput({ ...motor, kode: ' A01 ', nama: ' Vario ' }), motor);
});

test('validasi motor menolak field asing dan angka negatif', () => {
  assert.throws(() => validateMotorInput({ ...motor, admin: true }), /tidak dikenali/);
  assert.throws(() => validateMotorInput({ ...motor, harga: -1 }), /tidak boleh negatif/);
  assert.throws(() => validateMotorInput({ ...motor, harga: 1.5 }), /bilangan bulat/);
});

test('validasi kriteria menegakkan kombinasi key dan type', () => {
  const valid = { id: 'C1', label: 'Harga', key: 'harga', type: 'cost', bobot: 5 };
  assert.deepStrictEqual(validateKriteriaInput(valid), valid);
  assert.throws(
    () => validateCriteriaRelationship('harga', 'benefit'),
    /tidak valid/,
  );
  assert.throws(
    () => validateKriteriaInput({ ...valid, key: 'lainnya' }),
    /Key kriteria/,
  );
});

test('validasi subset SAW menyingkirkan duplikat', () => {
  const idA = '11111111-1111-4111-8111-111111111111';
  const idB = '22222222-2222-4222-8222-222222222222';
  assert.deepStrictEqual(validateSawIds([idA, idA, idB]), [idA, idB]);
  assert.throws(() => validateSawIds('A01'), /array UUID motor/);
});

test('validasi bobot override menolak key asing dan nol', () => {
  const kriteria = [{ key: 'harga' }, { key: 'cc' }];
  assert.deepStrictEqual(validateBobotOverride({ harga: 10 }, kriteria), { harga: 10 });
  assert.throws(() => validateBobotOverride({ tangki: 2 }, kriteria), /tidak dikenali/);
  assert.throws(() => validateBobotOverride({ harga: 0 }, kriteria), /positif/);
});
