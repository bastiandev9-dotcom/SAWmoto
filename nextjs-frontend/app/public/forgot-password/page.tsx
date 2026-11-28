'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { forgotPassword } from '@/lib/api';

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

export default function ForgotPasswordPage() {
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setResetToken('');
    setExpiresAt('');

    const normalizedUsername = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(normalizedUsername)) {
      setError('Username harus 3-32 karakter, hanya huruf kecil, angka, atau underscore');
      return;
    }

    setSubmitting(true);
    try {
      const result = await forgotPassword(normalizedUsername);
      setMessage(result.message);
      if (result.resetToken) {
        setResetToken(result.resetToken);
        setExpiresAt(result.expiresAt || '');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Gagal mengirim permintaan reset');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="Pemulihan Akun"
      title="Lupa Password"
      subtitle="Masukkan username Anda. Jika token reset tersedia, token akan ditampilkan di halaman ini."
      footer={(
        <>
          Ingat password? <Link href="/public/login">Kembali ke login</Link>
        </>
      )}
    >
      {message ? (
        <div className="auth-closed">
          <p className="auth-success" role="status">{message}</p>

          {resetToken ? (
            <>
              <div className="auth-token-box">
                <div className="auth-token-label">Token reset password</div>
                <code className="auth-token">{resetToken}</code>
                {expiresAt && (
                  <div className="auth-token-expiry">
                    Berlaku sampai {new Date(expiresAt).toLocaleString('id-ID')}
                  </div>
                )}
              </div>
              <p className="auth-note">
                Token hanya dapat dipakai satu kali. Jangan bagikan token ini kepada siapa pun.
              </p>
              <Link href={`/public/reset-password?token=${encodeURIComponent(resetToken)}`} className="btn-primary">
                Lanjut Reset Password
              </Link>
            </>
          ) : (
            <p className="auth-note">
              Hubungi admin untuk mendapatkan password baru. Setelah direset, semua session lama Anda akan berakhir.
            </p>
          )}

          <Link href="/public/login" className="btn-secondary" style={{ textAlign: 'center' }}>Ke Halaman Login</Link>
        </div>
      ) : (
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
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="btn-calc" disabled={submitting} style={{ cursor: submitting ? 'wait' : 'pointer' }}>
            {submitting ? 'Mengirim permintaan...' : 'Kirim Permintaan Reset'}
          </button>
        </form>
      )}
      <p className="auth-note">
        Demi keamanan, halaman ini tidak memberi tahu apakah username terdaftar atau tidak.
      </p>
    </AuthShell>
  );
}
