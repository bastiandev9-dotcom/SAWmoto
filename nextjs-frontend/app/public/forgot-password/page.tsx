'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { forgotPassword, pollPasswordReset } from '@/lib/api';

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;
const WAIT_KEY = 'sawmoto:reset-wait';
const WAIT_TTL_MS = 30 * 60 * 1000;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [requestToken, setRequestToken] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = sessionStorage.getItem(WAIT_KEY);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as { requestToken?: string; username?: string; startedAt?: number };
      if (!parsed.requestToken || !parsed.startedAt || Date.now() - parsed.startedAt > WAIT_TTL_MS) {
        sessionStorage.removeItem(WAIT_KEY);
        return;
      }
      setRequestToken(parsed.requestToken);
      setUsername(parsed.username || '');
      setWaiting(true);
    } catch {
      sessionStorage.removeItem(WAIT_KEY);
    }
  }, []);

  useEffect(() => {
    if (!waiting || !requestToken) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const result = await pollPasswordReset(requestToken);
        if (cancelled) return;

        if (result.status === 'approved' && result.token) {
          sessionStorage.removeItem(WAIT_KEY);
          const params = new URLSearchParams({ token: result.token });
          if (result.expiresAt) params.set('expiresAt', result.expiresAt);
          router.replace(`/public/reset-password?${params.toString()}`);
          return;
        }

        if (result.status === 'delivered') {
          sessionStorage.removeItem(WAIT_KEY);
          setWaiting(false);
          setRequestToken('');
          setMessage('Token sudah dibuat, tetapi halaman ini tidak menerimanya. Silakan minta reset ulang.');
          return;
        }
      } catch {
        // Tetap polling; gangguan jaringan sementara tidak menghentikan proses.
      }

      if (!cancelled) timer = setTimeout(poll, 5000);
    };

    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [waiting, requestToken, router]);

  const cancelWaiting = () => {
    sessionStorage.removeItem(WAIT_KEY);
    setWaiting(false);
    setRequestToken('');
    setMessage('');
    setError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setResetToken('');
    setExpiresAt('');
    setRequestToken('');
    setWaiting(false);
    sessionStorage.removeItem(WAIT_KEY);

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
        return;
      }

      if (result.requestToken) {
        setRequestToken(result.requestToken);
        setWaiting(true);
        sessionStorage.setItem(WAIT_KEY, JSON.stringify({
          requestToken: result.requestToken,
          username: normalizedUsername,
          startedAt: Date.now(),
        }));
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
      subtitle="Masukkan username Anda. Admin akan menyetujui permintaan dan token dikirim otomatis ke halaman ini."
      footer={(
        <>
          Ingat password? <Link href="/public/login">Kembali ke login</Link>
        </>
      )}
    >
      {waiting ? (
        <div className="auth-closed">
          <p className="auth-success" role="status">Permintaan reset sudah dikirim.</p>
          <p className="auth-note">
            Menunggu admin menyetujui permintaan{username ? ` untuk ${username}` : ''}. Jangan tutup halaman ini;
            token akan diterima otomatis di sini.
          </p>
          <button type="button" onClick={cancelWaiting} className="btn-secondary" style={{ cursor: 'pointer' }}>
            Batalkan
          </button>
        </div>
      ) : message ? (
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
              Hubungi admin untuk menyetujui permintaan reset Anda.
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
