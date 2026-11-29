'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { useToast } from '@/components/Toast';
import { resetPassword } from '@/lib/api';
import {
  clearResetRequest,
  clearResetToken,
  loadResetToken,
  saveResetToken,
} from '@/lib/passwordResetStorage';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [token, setToken] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    const urlExpiry = params.get('expiresAt');

    if (urlToken) {
      const expiry = urlExpiry || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      setToken(urlToken);
      setExpiresAt(expiry);
      saveResetToken(urlToken, expiry);
      return;
    }

    const stored = loadResetToken();
    if (stored) {
      setToken(stored.token);
      setExpiresAt(new Date(stored.expiresAt).toISOString());
    }
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!token.trim()) {
      setError('Token reset wajib diisi');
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
      await resetPassword(token.trim(), password);
      clearResetToken();
      clearResetRequest();
      showToast('Password berhasil direset. Silakan login.', 'success');
      router.replace('/public/login');
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Gagal mereset password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="Pemulihan Akun"
      title="Reset Password"
      subtitle="Masukkan token reset dan password baru Anda."
      footer={(
        <>
          Belum punya token? <Link href="/public/forgot-password">Minta reset password</Link>
        </>
      )}
    >
      <form onSubmit={handleSubmit}>
        {expiresAt && (
          <p className="auth-note" style={{ marginBottom: '1rem' }}>
            Token berlaku sampai {new Date(expiresAt).toLocaleString('id-ID')}.
          </p>
        )}
        <div className="form-group">
          <label htmlFor="token">Token Reset</label>
          <input
            id="token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Tempel token reset di sini"
            autoComplete="off"
            style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password Baru</label>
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
          <label htmlFor="confirmPassword">Konfirmasi Password Baru</label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Ulangi password baru"
            required
          />
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn-calc" disabled={submitting} style={{ cursor: submitting ? 'wait' : 'pointer' }}>
          {submitting ? 'Menyimpan password...' : 'Reset Password'}
        </button>
      </form>
      <p className="auth-note">
        Token hanya berlaku satu kali dan memiliki masa kedaluwarsa. Setelah reset, semua session lama akan berakhir.
      </p>
      <p className="auth-note">
        <Link href="/public/login">Kembali ke login</Link>
      </p>
    </AuthShell>
  );
}
