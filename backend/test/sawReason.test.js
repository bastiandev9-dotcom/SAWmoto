const test = require('node:test');
const assert = require('node:assert/strict');
const { hitungSAW } = require('../lib/saw');
const { buildReasons } = require('../lib/sawReason');

const kriteria = [
  { key: 'harga', type: 'cost', bobot: 5 },
  { key: 'tangki', type: 'benefit', bobot: 3 },
  { key: 'cc', type: 'benefit', bobot: 4 },
];

const motor = (id, nama, harga, tangki, cc) => ({ id, nama, harga, tangki, cc });

function build(motors, bobot) {
  return buildReasons(hitungSAW(motors, kriteria, bobot));
}

test('juara menjelaskan trade-off beserta bobot penentu', () => {
  const result = build([
    motor('a', 'Verza 150', 19490000, 13.5, 150),
    motor('b', 'Vario 125', 11550000, 5.5, 125),
    motor('c', 'CBR 250', 68900000, 13.7, 250),
  ]);

  assert.equal(result[0].nama, 'Verza 150');
  assert.equal(
    result[0].reason,
    'Verza 150 juara karena tangki +8 L (bobot 3) dan CC +25 cc (bobot 4), meski lebih mahal Rp7,94 juta (bobot 5). Selisih Vi 0,11.',
  );
});

test('juara yang unggul di semua kriteria tidak memakai kata tapi', () => {
  const result = build([
    motor('a', 'Vario 125', 11550000, 5.5, 125),
    motor('b', 'Beat Pop', 15150000, 3.7, 113),
  ]);

  assert.match(result[0].reason, /unggul di semua kriteria/);
  assert.match(result[0].reason, /lebih murah Rp3,6 juta/);
  assert.match(result[0].reason, /tangki \+1,8 L/);
  assert.match(result[0].reason, /CC \+12 cc/);
  assert.doesNotMatch(result[0].reason, /tapi/);
});

test('perubahan bobot mengubah kriteria penentu', () => {
  const result = build([
    motor('a', 'Verza 150', 19490000, 13.5, 150),
    motor('b', 'Mega Pro', 21360000, 13.7, 150),
    motor('c', 'CBR 250', 68900000, 13.7, 250),
  ], { harga: 1, tangki: 10, cc: 10 });

  assert.equal(result[0].nama, 'CBR 250');
  assert.match(result[0].reason, /CC \+100 cc \(bobot 10\)/);
  assert.match(result[0].reason, /lebih mahal Rp47,54 juta \(bobot 1\)/);
  assert.match(result[0].reason, /Selisih Vi 3,37/);
  assert.doesNotMatch(result[0].reason, /tangki/);
});

test('peringkat lain memakai faktor kontribusi utama', () => {
  const result = build([
    motor('a', 'Verza 150', 19490000, 13.5, 150),
    motor('b', 'Vario 125', 11550000, 5.5, 125),
    motor('c', 'CBR 250', 68900000, 13.7, 250),
  ]);

  const vario = result.find((item) => item.nama === 'Vario 125');
  assert.match(vario.reason, /Dibanding Verza 150/);
  assert.match(vario.reason, /lebih murah Rp7,94 juta/);
  assert.match(vario.reason, /tangki 8 L lebih kecil/);
  assert.match(vario.reason, /CC 25 cc lebih kecil/);
  assert.match(vario.reason, /faktor utama: kontribusi tangki lebih kecil \(bobot 3\)/);
  assert.match(vario.reason, /Selisih Vi 0,11/);
});

test('alasan menghormati subset motor yang dipilih', () => {
  const result = build([
    motor('a', 'Vario 125', 11550000, 5.5, 125),
    motor('b', 'Beat Pop', 15150000, 3.7, 113),
    motor('c', 'Supra GTR 150', 21550000, 3.7, 125),
    motor('d', 'New Sonic 150', 21400000, 3.7, 150),
  ]);

  assert.equal(result.length, 4);
  assert.equal(result[0].nama, 'Vario 125');
  const allReasons = result.map((item) => item.reason).join(' ');
  assert.match(allReasons, /Vario 125/);
  assert.doesNotMatch(allReasons, /Verza|Mega Pro|CBR|PCX/);
});

test('subset dan perubahan bobot dipakai bersamaan', () => {
  const result = build([
    motor('a', 'Vario 125', 11550000, 5.5, 125),
    motor('b', 'Beat Pop', 15150000, 3.7, 113),
    motor('c', 'Supra GTR 150', 21550000, 3.7, 125),
    motor('d', 'New Sonic 150', 21400000, 3.7, 150),
  ], { harga: 1, tangki: 10, cc: 10 });

  assert.equal(result[0].nama, 'Vario 125');
  assert.match(result[0].reason, /lebih murah Rp9,85 juta \(bobot 1\)/);
  assert.match(result[0].reason, /CC -25 cc \(bobot 10\)/);
  assert.doesNotMatch(result.map((item) => item.reason).join(' '), /Verza|Mega Pro|CBR|PCX/);
});

test('selisih nol dihilangkan dan harga membulatkan unit', () => {
  const result = build([
    motor('a', 'Motor A', 1000000, 10, 150),
    motor('b', 'Motor B', 1999999, 10, 150),
    motor('c', 'Motor C', 3000000, 10, 150),
  ]);

  assert.match(result[0].reason, /lebih murah Rp1 juta/);
  assert.doesNotMatch(result[0].reason, /ribu/);
  assert.doesNotMatch(result[1].reason, /tangki sama/);
  assert.doesNotMatch(result[1].reason, /CC sama/);
});

test('nilai Vi sama memakai aturan ID', () => {
  const result = build([
    motor('a', 'Motor A', 10000000, 5, 125),
    motor('b', 'Motor B', 10000000, 5, 125),
  ]);

  assert.match(result[1].reason, /Nilai Vi-nya sama dengan Motor A/);
  assert.match(result[1].reason, /ID/);
});

test('satu motor dan input kosong ditangani', () => {
  const result = build([motor('a', 'Motor A', 10000000, 5, 125)]);
  assert.match(result[0].reason, /pembanding/);
  assert.deepEqual(buildReasons([]), []);
});

test('fallback tanpa data bobot tetap memakai angka asli', () => {
  const result = buildReasons([
    { id: 'a', nama: 'Motor A', harga: 10000000, tangki: 6, cc: 150, vi: 9, rank: 1 },
    { id: 'b', nama: 'Motor B', harga: 12000000, tangki: 5, cc: 125, vi: 8, rank: 2 },
  ]);

  assert.match(result[0].reason, /lebih murah Rp2 juta/);
  assert.match(result[0].reason, /tangki \+1 L/);
  assert.match(result[0].reason, /CC \+25 cc/);
  assert.match(result[1].reason, /Dibanding Motor A/);
});
