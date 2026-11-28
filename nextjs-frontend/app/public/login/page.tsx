'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import { getSetupStatus } from '@/lib/api';
import { getNextPathFromLocation } from '@/lib/navigation';

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const { showToast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [setupAvailable, setSetupAvailable] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(getNextPathFromLocation());
  }, [user, loading, router]);

  useEffect(() => {
    let active = true;
    getSetupStatus()
      .then((status) => { if (active) setSetupAvailable(status.available); })
      .catch(() => { if (active) setSetupAvailable(false); });
    return () => { active = false; };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedIn = await login(username.trim().toLowerCase(), password);
      showToast(`Login berhasil sebagai ${loggedIn.role}`, 'success');
      router.replace(getNextPathFromLocation());
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Login gagal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="Akun"
      title="Login"
      subtitle="Masuk untuk mengelola motor pribadi dan menghitung perbandingan SAW."
      footer={(
        <>
          Belum punya akun? <Link href="/public/register">Daftar sekarang</Link>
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
            placeholder="username"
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
            autoComplete="current-password"
            placeholder="Minimal 10 karakter"
            required
          />
        </div>
        <div style={{ textAlign: 'right', marginTop: '-0.4rem', marginBottom: '1rem' }}>
          <Link href="/public/forgot-password" style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 600 }}>
            Lupa password?
          </Link>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn-calc" disabled={submitting} style={{ cursor: submitting ? 'wait' : 'pointer' }}>
          {submitting ? 'Memproses...' : 'Login'}
        </button>
      </form>
      {setupAvailable && (
        <p className="auth-note">
          Belum ada admin? <Link href="/public/setup">Buat admin pertama</Link>
        </p>
      )}
    </AuthShell>
  );
}
