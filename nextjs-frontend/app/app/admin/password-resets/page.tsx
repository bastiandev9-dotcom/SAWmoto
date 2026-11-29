'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import {
  approvePasswordReset,
  getPasswordResetRequests,
  PasswordResetRequest,
} from '@/lib/api';

const fmtDate = (value: string) => new Date(value).toLocaleString('id-ID');
const roleClass = (role: string) => role === 'admin' ? 'type-moped' : role === 'viewer' ? 'type-matic' : 'type-sport';

export default function PasswordResetsPage() {
  const { loading, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [fetching, setFetching] = useState(true);
  const [approvingId, setApprovingId] = useState('');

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

  const handleApprove = async (request: PasswordResetRequest) => {
    setApprovingId(request.userId);
    try {
      await approvePasswordReset(request.userId);
      await load();
      showToast('Disetujui. Token dibuat saat user kembali ke halaman lupa password.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Gagal menyetujui permintaan', 'error');
    } finally {
      setApprovingId('');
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
        <p>Setujui permintaan user. Request berlaku 24 jam; user boleh menutup halaman dan token dibuat saat kembali.</p>
      </div>

      <div className="section" style={{ paddingTop: '2rem' }}>
        <div className="card">
          <div className="card-title">Menunggu Persetujuan</div>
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
                      {request.approvedAt
                        ? ` · Disetujui ${fmtDate(request.approvedAt)}`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '0.55rem 1rem', fontSize: '0.82rem', cursor: 'pointer' }}
                    disabled={approvingId === request.userId}
                    onClick={() => handleApprove(request)}
                  >
                    {approvingId === request.userId
                      ? 'Memproses...'
                      : request.approvedAt ? 'Setujui Ulang' : 'Setujui'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ marginTop: '1.5rem' }}>
          <div className="card-title">Catatan</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            User tidak perlu menunggu di halaman. Request tersimpan 24 jam di browser; setelah disetujui, token
            dibuat saat user kembali. Jika lewat 24 jam, user harus mengirim permintaan baru.
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: '0.5rem' }}>
            “Setujui Ulang” akan membatalkan token yang belum dipakai dan membuat token baru saat user kembali.
          </p>
        </div>
      </div>
    </>
  );
}
