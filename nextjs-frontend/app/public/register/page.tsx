'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import { getNextPathFromLocation } from '@/lib/navigation';

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading, register } = useAuth();
  const { showToast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && user) router.replace(getNextPathFromLocation());
  }, [user, loading, router]);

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
      const created = await register(normalizedUsername, password);
      showToast(`Akun ${created.username} berhasil dibuat`, 'success');
      router.replace(getNextPathFromLocation());
    } catch (registerError) {
      setError(registerError instanceof Error ? registerError.message : 'Registrasi gagal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="Akun Baru"
      title="Daftar"
      subtitle="Buat akun untuk menyimpan dan mengelola motor pribadi Anda. Data Anda tidak terlihat oleh pengguna lain."
      footer={(
        <>
          Sudah punya akun? <Link href="/public/login">Login</Link>
        </>
      )}
    >
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            placeholder="contoh: budi_01"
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
          {submitting ? 'Membuat akun...' : 'Daftar'}
        </button>
      </form>
      <p className="auth-note">
        Motor yang Anda tambahkan bersifat pribadi. Admin hanya mengelola katalog motor bersama.
      </p>
    </AuthShell>
  );
}
