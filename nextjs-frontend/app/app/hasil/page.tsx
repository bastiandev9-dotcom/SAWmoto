'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { RankedMotor } from '@/lib/api';
import ModalPortal from '@/components/ModalPortal';
import { Icon } from '@iconify/react';
import { CiCalculator2 } from "react-icons/ci";
import { RxDoubleArrowRight } from "react-icons/rx";

const fmt = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
const f4 = (n: number) => parseFloat(n.toFixed(4));
const medals: Record<number, React.ReactNode> = { 1: <Icon icon="emojione:1st-place-medal" />, 2: <Icon icon="emojione:2nd-place-medal" />, 3: <Icon icon="emojione:3rd-place-medal" /> };

export default function HasilPage() {
  const [ranked, setRanked] = useState<RankedMotor[]>([]);
  const [status, setStatus] = useState<'loading' | 'empty' | 'ready'>('loading');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<RankedMotor | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('sawResult');
    if (saved) {
      try {
        const parsed: RankedMotor[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length) {
          setRanked(parsed.map((m, i) => ({ ...m, rank: i + 1 })));
          setStatus('ready');
          return;
        }
      } catch { /* data rusak -> minta hitung ulang */ }
    }
    setStatus('empty');
  }, []);

  if (status === 'loading') return <div style={{ padding: '4rem', textAlign: 'center' }}>Memuat data ranking...</div>;

  if (status === 'empty') {
    return (
      <div className="section" style={{ paddingTop: '4rem', textAlign: 'center' }}>
        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}><CiCalculator2 /></div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', color: 'var(--text)', marginBottom: '0.5rem' }}>Belum Ada Hasil</div>
        <p style={{ color: 'var(--text-muted)', maxWidth: '460px', margin: '0 auto 1.5rem' }}>
          Hasil & ranking hanya muncul setelah kamu menghitung SAW di Kalkulator. Lakukan perhitungan terlebih dahulu.
        </p>
        <Link href="/app/hitung" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          Buka Kalkulator SAW <RxDoubleArrowRight size={20} />
        </Link>
      </div>
    );
  }

  const maxVi = ranked[0].vi;
  const hasReasons = ranked.some(m => Boolean(m.reason));
  const wHarga = typeof ranked[0].w_harga === 'number' ? ranked[0].w_harga : null;
  const wTangki = typeof ranked[0].w_tangki === 'number' ? ranked[0].w_tangki : null;
  const wCc = typeof ranked[0].w_cc === 'number' ? ranked[0].w_cc : null;
  const hasWeights = wHarga !== null && wTangki !== null && wCc !== null;
  const top3 = ranked.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]];
  const podiumCls = ['pod-2', 'pod-1', 'pod-3'];
  const podiumMedals = [<Icon icon="emojione:2nd-place-medal" />, <Icon icon="emojione:1st-place-medal" />, <Icon icon="emojione:3rd-place-medal" />];
  const podiumNums = ['2', '1', '3'];

  const getNorm = (motor: RankedMotor, key: string) => motor[`r_${key}`] as number;

  const filteredRanked = filter === 'all' ? ranked : ranked.filter(m => m.tipe === filter);

  return (
    <>
      <div className="page-hero">
        <div className="hero-badge">Hasil SAW</div>
        <h1>Ranking Motor Honda</h1>
        <p>Peringkat {ranked.length} motor Honda berdasarkan metode SAW.</p>
      </div>

      <div className="ranking-layout">
        <div className="section-label">Podium Teratas</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '1rem', margin: '2rem 0 3rem' }}>
          {podiumOrder.map((m, i) => m && (
            <div key={m.id} className={`podium-item ${podiumCls[i]}`}>
              <div className="podium-avatar">{podiumMedals[i]}</div>
              <div className="podium-name">{m.nama}</div>
              <div className="podium-score">{f4(m.vi)}</div>
              <div className="podium-block">{podiumNums[i]}</div>
            </div>
          ))}
        </div>

        <div className="card" style={{ marginTop: '1rem' }}>
          <div className="card-title">Alasan Hasil</div>
          {hasReasons && hasWeights && (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '1rem' }}>
              Berdasarkan bobot Harga {wHarga} · Tangki {wTangki} · CC {wCc}, dari {ranked.length} motor yang dibandingkan.
            </p>
          )}
          {hasReasons ? (
            <div style={{ display: 'grid', gap: '0.6rem', maxHeight: '26rem', overflowY: 'auto', paddingRight: '0.4rem' }}>
              {ranked.map(m => (
                <div key={m.id} style={{ display: 'flex', gap: '0.8rem', alignItems: 'flex-start', padding: '0.7rem 0.9rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: '10px' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--accent)', lineHeight: 1, minWidth: '1.8rem' }}>{m.rank}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{m.nama}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', lineHeight: 1.5, marginTop: '0.15rem' }}>
                      {m.reason ?? 'Alasan belum tersedia. Hitung ulang di kalkulator untuk melihat alasan.'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              Hasil ini dibuat sebelum fitur alasan tersedia. Hitung ulang di Kalkulator SAW untuk melihat alasan tiap peringkat.
            </p>
          )}
        </div>

        <div className="section-label" style={{ marginTop: '2rem' }}>Ranking Lengkap</div>
        <div className="filter-bar" style={{ marginBottom: '1rem' }}>
          {['all', 'Matic', 'Moped', 'Sport'].map(f => (
            <button key={f} className={`filter-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>{f === 'all' ? 'Semua' : f}</button>
          ))}
        </div>

        <div className="rank-grid">
          {filteredRanked.map(m => {
            const pct = (m.vi / maxVi * 100).toFixed(1);
            const cls = m.rank === 1 ? 'gold' : m.rank === 2 ? 'silver' : m.rank === 3 ? 'bronze' : '';
            const tc = m.tipe === 'Matic' ? 'type-matic' : m.tipe === 'Moped' ? 'type-moped' : 'type-sport';
            return (
              <div key={m.id} className={`rank-item ${cls} fade-up`} onClick={() => setSelected(m)}>
                <div className="rank-num">{m.rank}</div>
                <div><div className="rank-name">{m.nama}</div><div className="rank-tipe"><span className={`td-type ${tc}`}>{m.tipe}</span> · {fmt(m.harga)} · {m.cc}cc · {m.tangki}L</div></div>
                <div className="rank-bar-wrap"><div className="rank-bar" data-width={pct + '%'} style={{ width: pct + '%' }}></div></div>
                <div className="rank-score">{f4(m.vi)}</div>
                <div className="rank-medal">{medals[m.rank] || ''}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal */}
      {selected && (
        <ModalPortal>
          <div className="motor-modal-overlay" onClick={() => setSelected(null)}>
            <div className="motor-modal-panel" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
              <button onClick={() => setSelected(null)} style={{ position: 'absolute', top: '1rem', right: '1rem', zIndex: 2, background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}>✕</button>
              <div className="motor-modal-body">
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', color: 'var(--accent)', letterSpacing: '2px', marginBottom: '0.3rem' }}>{selected.nama}</div>
            <span className={`td-type ${selected.tipe === 'Matic' ? 'type-matic' : selected.tipe === 'Moped' ? 'type-moped' : 'type-sport'}`}>{selected.tipe}</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>Rank #{selected.rank} {medals[selected.rank] || ''}</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.8rem', margin: '1.2rem 0' }}>
              {[['Harga', fmt(selected.harga)], ['Tangki', selected.tangki + ' L'], ['CC', selected.cc + ' cc']].map(([l, v]) => (
                <div key={l} style={{ background: 'var(--surface2)', borderRadius: '10px', padding: '0.8rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{l}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: l === 'Harga' ? '0.78rem' : '1rem', marginTop: '0.2rem' }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Detail SAW</div>
            {(() => {
              const rC1 = getNorm(selected, 'harga'), rC2 = getNorm(selected, 'tangki'), rC3 = getNorm(selected, 'cc');
              const wC1 = selected.w_harga as number ?? 5, wC2 = selected.w_tangki as number ?? 3, wC3 = selected.w_cc as number ?? 4;
              return (
                <div>
                  {[['r_C1 (Harga)', f4(rC1)], ['r_C2 (Tangki)', f4(rC2)], ['r_C3 (CC)', f4(rC3)], [`Vi = ${wC1}×${f4(rC1)} + ${wC2}×${f4(rC2)} + ${wC3}×${f4(rC3)}`, f4(selected.vi)]].map(([l, v]) => (
                    <div key={String(l)} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.85rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>{l}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{v}</span>
                    </div>
                  ))}
                </div>
              );
            })()}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
