'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { forgotPassword, pollPasswordReset } from '@/lib/api';
import {
  clearResetRequest,
  clearResetToken,
  loadResetRequest,
  loadResetToken,
  saveResetRequest,
  saveResetToken,
} from '@/lib/passwordResetStorage';

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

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
    const storedToken = loadResetToken();
    if (storedToken) {
      const params = new URLSearchParams({ token: storedToken.token });
      params.set('expiresAt', new Date(storedToken.expiresAt).toISOString());
      router.replace(`/public/reset-password?${params.toString()}`);
      return;
    }

    const storedRequest = loadResetRequest();
    if (storedRequest) {
      setUsername(storedRequest.username);
      setRequestToken(storedRequest.requestToken);
      setWaiting(true);
    }
  }, [router]);

  useEffect(() => {
    if (!waiting || !requestToken) return;

    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (cancelled || inFlight) return;

      if (document.visibilityState === 'hidden') {
        timer = setTimeout(poll, 1000);
        return;
      }

      inFlight = true;
      try {
        const result = await pollPasswordReset(requestToken);
        if (cancelled) return;

        if (result.status === 'approved' && result.token) {
          saveResetToken(result.token, result.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), username);
          clearResetRequest();
          setWaiting(false);
          const params = new URLSearchParams({ token: result.token });
          if (result.expiresAt) params.set('expiresAt', result.expiresAt);
          router.replace(`/public/reset-password?${params.toString()}`);
          return;
        }

        if (result.status === 'delivered') {
          const storedToken = loadResetToken();
          if (storedToken) {
            const params = new URLSearchParams({ token: storedToken.token });
            params.set('expiresAt', new Date(storedToken.expiresAt).toISOString());
            router.replace(`/public/reset-password?${params.toString()}`);
            return;
          }
          clearResetRequest();
          setWaiting(false);
          setRequestToken('');
          setMessage('Token sudah dibuat, tetapi tidak tersimpan di browser ini. Silakan minta reset ulang.');
          return;
        }

        if (result.status === 'none') {
          clearResetRequest();
          setWaiting(false);
          setRequestToken('');
          setMessage('Permintaan reset tidak ditemukan atau sudah kedaluwarsa. Silakan kirim permintaan baru.');
          return;
        }

        timer = setTimeout(poll, 300);
      } catch {
        if (!cancelled) timer = setTimeout(poll, 3000);
      } finally {
        inFlight = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || cancelled || inFlight) return;
      if (timer) clearTimeout(timer);
      poll();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [waiting, requestToken, username, router]);

  const cancelWaiting = () => {
    clearResetRequest();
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
    clearResetRequest();
    clearResetToken();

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
        const tokenExpiry = result.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        saveResetToken(result.resetToken, tokenExpiry, normalizedUsername);
        setResetToken(result.resetToken);
        setExpiresAt(tokenExpiry);
        return;
      }

      if (result.requestToken) {
        saveResetRequest(result.requestToken, normalizedUsername);
        setRequestToken(result.requestToken);
        setWaiting(true);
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
      subtitle="Masukkan username Anda. Permintaan disimpan 24 jam; admin dapat menyetujui kapan saja dan token dibuat saat Anda kembali."
      footer={(
        <>
          Ingat password? <Link href="/public/login">Kembali ke login</Link>
        </>
      )}
    >
      {waiting ? (
        <div className="auth-closed">
          <p className="auth-success" role="status">Permintaan reset sudah disimpan.</p>
          <p className="auth-note">
            Menunggu admin menyetujui{username ? ` untuk ${username}` : ''}. Anda boleh menutup halaman ini;
            status akan dilanjutkan saat Anda kembali dalam 24 jam.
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
                Token tersimpan di browser ini dan hanya dapat dipakai satu kali.
              </p>
              <Link href={`/public/reset-password?token=${encodeURIComponent(resetToken)}&expiresAt=${encodeURIComponent(expiresAt)}`} className="btn-primary">
                Lanjut Reset Password
              </Link>
            </>
          ) : (
            <button
              type="button"
              className="btn-primary"
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setMessage('');
                setError('');
              }}
            >
              Kirim Permintaan Lagi
            </button>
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
