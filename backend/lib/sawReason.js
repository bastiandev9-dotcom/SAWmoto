const EPSILON = 1e-9;
const ZERO_DIFF = 0.05;
const KEYS = [
  { key: 'harga', label: 'Harga', mid: 'harga', unit: 'Rp' },
  { key: 'tangki', label: 'Tangki', mid: 'tangki', unit: 'L' },
  { key: 'cc', label: 'CC', mid: 'CC', unit: 'cc' },
];

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatNumber(value, decimals = 2) {
  const rounded = Math.abs(round(value, decimals));
  const [integer, decimal] = rounded.toFixed(decimals).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const trimmed = (decimal || '').replace(/0+$/, '');
  return trimmed ? `${grouped},${trimmed}` : grouped;
}

function formatRupiah(value) {
  const absolute = Math.abs(value);
  if (absolute >= 1e6) {
    const millions = round(absolute / 1e6, 2);
    return millions < 1000
      ? `Rp${formatNumber(millions)} juta`
      : `Rp${formatNumber(millions / 1000)} miliar`;
  }
  if (absolute >= 1e3) {
    const thousands = round(absolute / 1e3, 2);
    return thousands < 1000
      ? `Rp${formatNumber(thousands)} ribu`
      : `Rp${formatNumber(thousands / 1000)} juta`;
  }
  return `Rp${formatNumber(absolute)}`;
}

function formatMargin(value) {
  return formatNumber(Math.abs(value), Math.abs(value) >= 0.01 ? 2 : 4);
}

function joinList(items) {
  if (!items.length) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, dan ${items[items.length - 1]}`;
}

function rawClause(def, diff, options = {}) {
  if (Math.abs(diff) < ZERO_DIFF) return null;
  if (def.key === 'harga') {
    return diff > 0 ? `lebih mahal ${formatRupiah(diff)}` : `lebih murah ${formatRupiah(-diff)}`;
  }
  if (options.signed) {
    return `${def.mid} ${diff > 0 ? '+' : '-'}${formatNumber(Math.abs(diff))} ${def.unit}`;
  }
  return diff > 0
    ? `${def.mid} ${formatNumber(diff)} ${def.unit} lebih besar`
    : `${def.mid} ${formatNumber(-diff)} ${def.unit} lebih kecil`;
}

function rawClauses(a, b, options) {
  return KEYS.map((def) => rawClause(def, a[def.key] - b[def.key], options)).filter(Boolean);
}

function weightsOf(motor) {
  const result = {};
  for (const def of KEYS) {
    const weight = motor[`w_${def.key}`];
    const normalized = motor[`r_${def.key}`];
    if (
      typeof weight !== 'number' || !Number.isFinite(weight)
      || typeof normalized !== 'number' || !Number.isFinite(normalized)
    ) {
      return null;
    }
    result[def.key] = { weight, contribution: weight * normalized };
  }
  return result;
}

function strictlyBetter(winner, runnerUp) {
  return KEYS.every((def) => {
    const diff = winner[def.key] - runnerUp[def.key];
    return def.key === 'harga' ? diff < -ZERO_DIFF : diff > ZERO_DIFF;
  });
}

function diffWithWeight(item) {
  const { def, raw, weight } = item;
  if (def.key === 'harga') {
    const phrase = raw > 0 ? `lebih mahal ${formatRupiah(raw)}` : `lebih murah ${formatRupiah(-raw)}`;
    return `${phrase} (bobot ${formatNumber(weight)})`;
  }
  return `${def.mid} ${raw > 0 ? '+' : '-'}${formatNumber(Math.abs(raw))} ${def.unit} (bobot ${formatNumber(weight)})`;
}

function tieReason(motor, opponent) {
  return `Nilai Vi-nya sama dengan ${opponent.nama}; urutan ditentukan oleh ID.`;
}

function winnerReason(winner, runnerUp) {
  const marginText = `Selisih Vi ${formatMargin(winner.vi - runnerUp.vi)}.`;
  const winnerWeights = weightsOf(winner);
  const runnerWeights = weightsOf(runnerUp);

  if (winnerWeights && runnerWeights) {
    const deltas = KEYS.map((def) => ({
      def,
      raw: winner[def.key] - runnerUp[def.key],
      weight: winnerWeights[def.key].weight,
      delta: winnerWeights[def.key].contribution - runnerWeights[def.key].contribution,
    }));
    const advantages = deltas.filter((item) => item.delta > EPSILON).sort((a, b) => b.delta - a.delta);
    const disadvantages = deltas.filter((item) => item.delta < -EPSILON).sort((a, b) => a.delta - b.delta);

    if (!disadvantages.length) {
      const clauses = rawClauses(winner, runnerUp, { signed: true });
      if (!clauses.length) return tieReason(winner, runnerUp);
      const prefix = strictlyBetter(winner, runnerUp) ? 'unggul di semua kriteria' : 'tidak kalah di semua kriteria';
      return `${winner.nama} ${prefix}: ${joinList(clauses)}. ${marginText}`;
    }

    return `${winner.nama} juara karena ${joinList(advantages.map(diffWithWeight))}, meski ${joinList(disadvantages.map(diffWithWeight))}. ${marginText}`;
  }

  const clauses = rawClauses(winner, runnerUp, { signed: true });
  if (!clauses.length) return tieReason(winner, runnerUp);
  if (strictlyBetter(winner, runnerUp)) {
    return `${winner.nama} unggul di semua kriteria: ${joinList(clauses)}. ${marginText}`;
  }
  return `${winner.nama} ${joinList(clauses)}. Itu yang membuatnya juara. ${marginText}`;
}

function rankingReason(motor, above) {
  const marginText = `Selisih Vi ${formatMargin(above.vi - motor.vi)}`;
  const clauses = rawClauses(motor, above);
  const comparison = clauses.length ? joinList(clauses) : 'spesifikasi sama';
  const motorWeights = weightsOf(motor);
  const aboveWeights = weightsOf(above);

  if (motorWeights && aboveWeights) {
    const losses = KEYS.map((def) => ({
      def,
      weight: motorWeights[def.key].weight,
      delta: motorWeights[def.key].contribution - aboveWeights[def.key].contribution,
    })).filter((item) => item.delta < -EPSILON).sort((a, b) => a.delta - b.delta);

    if (losses.length) {
      return `Dibanding ${above.nama}: ${comparison}. ${marginText}; faktor utama: kontribusi ${losses[0].def.mid} lebih kecil (bobot ${formatNumber(losses[0].weight)}).`;
    }
  }

  return `Dibanding ${above.nama}: ${comparison}. ${marginText}.`;
}

function buildReasons(ranked) {
  if (!Array.isArray(ranked)) {
    throw new TypeError('Data ranking harus berupa array');
  }
  if (!ranked.length) return [];

  return ranked.map((motor, index) => {
    const opponent = index === 0 ? ranked[1] : ranked[index - 1];
    if (!opponent) {
      return { ...motor, reason: 'Belum ada motor pembanding untuk menjelaskan peringkat ini.' };
    }
    if (Math.abs(motor.vi - opponent.vi) < EPSILON) {
      return { ...motor, reason: tieReason(motor, opponent) };
    }
    const reason = index === 0 ? winnerReason(motor, opponent) : rankingReason(motor, opponent);
    return { ...motor, reason };
  });
}

module.exports = { buildReasons };
