'use client';

import { ReactNode, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { LOGIN_PATH } from '@/lib/navigation';

export default function ProtectedGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading || user) return;
    const nextPath = `${pathname}${typeof window === 'undefined' ? '' : window.location.search}`;
    router.replace(`${LOGIN_PATH}?next=${encodeURIComponent(nextPath)}`);
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return (
      <section className="section" style={{ paddingTop: '8rem', textAlign: 'center' }}>
        <div className="card" style={{ maxWidth: '420px', margin: '0 auto' }}>
          <div className="section-label">Sesi</div>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            {loading ? 'Memeriksa sesi login...' : 'Mengarahkan ke halaman login...'}
          </p>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
