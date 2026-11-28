'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import { getSetupStatus } from '@/lib/api';
import { getNextPathFromLocation } from '@/lib/navigation';

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

export default function SetupPage() {
  const router = useRouter();
  const { setupAdmin } = useAuth();
  const { showToast } = useToast();
  const [status, setStatus] = useState<'loading' | 'available' | 'closed' | 'error'>('loading');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getSetupStatus()
      .then((result) => { if (active) setStatus(result.available ? 'available' : 'closed'); })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const normalizedUsername = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(normalizedUsername)) {
      setError('Username harus 3-32 karakter, hanya huruf kecil, angka, atau underscore');
      return;
    }
    if (password.length < 10 || password.length > 128) {
      setError('Password harus 10-128 karakter');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak sama');
      return;
    }

    setSubmitting(true);
    try {
      const created = await setupAdmin(normalizedUsername, password);
      showToast(`Admin ${created.username} berhasil dibuat`, 'success');
      router.replace(getNextPathFromLocation());
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : 'Setup admin gagal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="Setup Awal"
      title="Buat Admin Pertama"
      subtitle="Halaman ini hanya aktif selama belum ada admin. Setelah admin dibuat, registrasi admin ditutup."
      footer={(
        <>
          Sudah punya akun? <Link href="/public/login">Login</Link>
        </>
      )}
    >
      {status === 'loading' && <p className="auth-note">Memeriksa status setup...</p>}

      {status === 'error' && (
        <p className="auth-error" role="alert">
          Gagal memeriksa status setup. Pastikan backend berjalan.
        </p>
      )}

      {status === 'closed' && (
        <div className="auth-closed">
          <p>Admin sudah tersedia. Registrasi admin tidak lagi dibuka.</p>
          <Link href="/public/login" className="btn-primary">Ke Halaman Login</Link>
        </div>
      )}

      {status === 'available' && (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username Admin</label>
            <input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              placeholder="admin"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Minimal 10 karakter"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="confirmPassword">Konfirmasi Password</label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Ulangi password"
              required
            />
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="btn-calc" disabled={submitting} style={{ cursor: submitting ? 'wait' : 'pointer' }}>
            {submitting ? 'Membuat admin...' : 'Buat Admin'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
