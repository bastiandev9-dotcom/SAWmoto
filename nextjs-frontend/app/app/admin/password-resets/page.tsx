'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import {
  getPasswordResetRequests,
  issuePasswordResetToken,
  PasswordResetRequest,
} from '@/lib/api';

type IssuedToken = {
  username: string;
  token: string;
  expiresAt: string;
  link: string;
};

const fmtDate = (value: string) => new Date(value).toLocaleString('id-ID');
const roleClass = (role: string) => role === 'admin' ? 'type-moped' : role === 'viewer' ? 'type-matic' : 'type-sport';

export default function PasswordResetsPage() {
  const { loading, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [fetching, setFetching] = useState(true);
  const [issuingId, setIssuingId] = useState('');
  const [issued, setIssued] = useState<IssuedToken | null>(null);

  const load = useCallback(async () => {
    setFetching(true);
    try {
      setRequests(await getPasswordResetRequests());
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Gagal memuat permintaan reset', 'error');
    } finally {
      setFetching(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!loading && isAdmin) load();
  }, [loading, isAdmin, load]);

  const handleIssue = async (request: PasswordResetRequest) => {
    setIssuingId(request.userId);
    try {
      const result = await issuePasswordResetToken(request.userId);
      setIssued({
        username: request.username,
        token: result.token,
        expiresAt: result.expiresAt,
        link: `${window.location.origin}/public/reset-password?token=${encodeURIComponent(result.token)}`,
      });
      await load();
      showToast('Token reset dibuat', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Gagal membuat token', 'error');
    } finally {
      setIssuingId('');
    }
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} disalin`, 'success');
    } catch {
      showToast('Gagal menyalin. Salin manual dari kotak.', 'error');
    }
  };

  if (loading) {
    return <div style={{ padding: '4rem', textAlign: 'center' }}>Memeriksa akses...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="section" style={{ paddingTop: '4rem', textAlign: 'center' }}>
        <div className="card" style={{ maxWidth: '460px', margin: '0 auto' }}>
          <div className="card-title">Akses Ditolak</div>
          <p style={{ color: 'var(--text-muted)' }}>Halaman ini hanya dapat diakses admin.</p>
          <Link href="/app/data" className="btn-primary" style={{ marginTop: '1rem', display: 'inline-block' }}>
            Kembali ke Data Motor
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-hero">
        <div className="hero-badge">Admin</div>
        <h1>Permintaan Reset Password</h1>
        <p>Buat token reset untuk user yang lupa password, lalu kirim token atau link tersebut secara manual.</p>
      </div>

      <div className="section" style={{ paddingTop: '2rem' }}>
        {issued && (
          <div className="card" style={{ marginBottom: '1.5rem', borderColor: 'var(--accent)' }}>
            <div className="card-title">Token Siap Dikirim</div>
            <p style={{ color: 'var(--text-muted)', marginBottom: '0.8rem' }}>
              Untuk <strong style={{ color: 'var(--text)' }}>{issued.username}</strong>. Berlaku sampai {fmtDate(issued.expiresAt)}.
            </p>
            <div className="form-group">
              <label htmlFor="issued-token">Token</label>
              <input id="issued-token" readOnly value={issued.token} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }} />
            </div>
            <div className="form-group">
              <label htmlFor="issued-link">Link Reset</label>
              <input id="issued-link" readOnly value={issued.link} style={{ fontSize: '0.78rem' }} />
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button type="button" className="filter-btn active" style={{ cursor: 'pointer' }} onClick={() => copy(issued.token, 'Token')}>
                Salin Token
              </button>
              <button type="button" className="filter-btn active" style={{ cursor: 'pointer' }} onClick={() => copy(issued.link, 'Link')}>
                Salin Link
              </button>
              <button type="button" className="filter-btn" style={{ cursor: 'pointer' }} onClick={() => setIssued(null)}>
                Tutup
              </button>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '0.8rem' }}>
              Token hanya tampil sekali. Membuat token baru akan membatalkan token sebelumnya.
            </p>
          </div>
        )}

        <div className="card">
          <div className="card-title">Menunggu Reset</div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <button type="button" className="filter-btn" style={{ cursor: 'pointer' }} onClick={load} disabled={fetching}>
              {fetching ? 'Memuat...' : 'Muat Ulang'}
            </button>
          </div>

          {fetching ? (
            <p style={{ color: 'var(--text-muted)' }}>Memuat permintaan...</p>
          ) : requests.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>Tidak ada permintaan reset password.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.7rem' }}>
              {requests.map((request) => (
                <div
                  key={request.id}
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem', alignItems: 'center', justifyContent: 'space-between', padding: '0.8rem 1rem', background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: '10px' }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {request.username}{' '}
                      <span className={`td-type ${roleClass(request.role)}`}>{request.role}</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Diminta {fmtDate(request.requestedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '0.55rem 1rem', fontSize: '0.82rem', cursor: 'pointer' }}
                    disabled={issuingId === request.userId}
                    onClick={() => handleIssue(request)}
                  >
                    {issuingId === request.userId ? 'Membuat...' : 'Buat Token'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
