'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { FiHexagon } from "react-icons/fi";
import { IoMdClose } from "react-icons/io";
import { GiHamburgerMenu } from "react-icons/gi";
import { useAuth } from '@/components/AuthProvider';

const publicLinks = [
  { href: '/public', label: 'Beranda' },
  { href: '/public/tentang', label: 'Tentang' },
];

const appLinks = [
  { href: '/app/data', label: 'Data Motor' },
  { href: '/app/hitung', label: 'Kalkulator SAW' },
  { href: '/app/hasil', label: 'Hasil & Ranking' },
  { href: '/public/tentang', label: 'Tentang' },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const links = user
    ? [
        appLinks[0],
        ...(isAdmin ? [{ href: '/app/admin/password-resets', label: 'Reset Password' }] : []),
        ...appLinks.slice(1),
      ]
    : publicLinks;

  const handleLogout = async () => {
    router.push('/public');
    try {
      await logout();
    } catch {
      router.push('/public/login');
    }
  };

  return (
    <nav className="navbar">
      <div className="nav-brand">
        <Link href="/public" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none', color: 'inherit' }}>
          <span className="nav-logo"><FiHexagon /></span>
          <span className="nav-title">SAW<em>moto</em></span>
        </Link>
      </div>
      <ul className={`nav-links ${open ? 'open' : ''}`}>
        {links.map((l, i) => (
          <li key={l.href} style={{ animationDelay: `${0.45 + i * 0.1}s` }}>
            <Link href={l.href} className={pathname === l.href ? 'active' : ''} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          </li>
        ))}
        <li>
          {loading ? (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '0.35rem 0.75rem' }}>Memuat sesi...</span>
          ) : user ? (
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <button type="button" onClick={handleLogout} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '8px', color: 'inherit', cursor: 'pointer', font: 'inherit', padding: '0.35rem 0.75rem' }}>
                Logout
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
              <Link href="/public/login" className={pathname === '/public/login' ? 'active' : ''} onClick={() => setOpen(false)}>
                Login
              </Link>
              <Link href="/public/register" className={pathname === '/public/register' ? 'active' : ''} onClick={() => setOpen(false)}>
                Daftar
              </Link>
            </div>
          )}
        </li>
      </ul>
      <button className="hamburger" onClick={() => setOpen(!open)} aria-label={open ? 'Tutup menu' : 'Buka menu'} aria-expanded={open}>
        {open ? <IoMdClose /> : <GiHamburgerMenu />}
      </button>
    </nav>
  );
}
