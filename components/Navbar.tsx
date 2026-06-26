'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/attendance', label: 'Attendance' },
  { href: '/students', label: 'Students' },
  { href: '/classes', label: 'Classes' },
];

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    // Bootstrap's JS bundle (for the mobile collapse toggle) is only ever
    // needed client-side, so it's loaded lazily here instead of in layout.tsx.
    import('bootstrap/dist/js/bootstrap.bundle.min.js');
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchUser = async () => {
      try {
        const res = await fetch('/api/me');
        const data = await res.json();
        if (!cancelled && data.user) {
          setRole(data.user.role);
        }
      } catch {
        // silently ignore - navbar just won't show the role badge / Events link
      }
    };

    fetchUser();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/logout', { method: 'POST' });
      router.push('/');
    } finally {
      setLoggingOut(false);
    }
  };

  const isActive = (href: string) =>
    pathname === href || (href !== '/dashboard' && pathname?.startsWith(href));

  return (
    <nav className="navbar navbar-expand-lg sticky-top" style={{ background: 'var(--brand-dark)' }}>
      <div className="container">
        <Link href="/dashboard" className="navbar-brand d-flex align-items-center gap-2 text-white fw-bold">
          <span
            className="d-inline-flex align-items-center justify-content-center rounded-circle"
            style={{ width: 32, height: 32, background: 'var(--accent)', color: '#1e1b2e' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </span>
          Attendance App
        </Link>

        <button
          className="navbar-toggler border-0 text-white"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavbar"
          aria-controls="mainNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mainNavbar">
          <ul className="navbar-nav ms-auto align-items-lg-center gap-lg-1">
            {NAV_LINKS.map((link) => (
              <li className="nav-item" key={link.href}>
                <Link
                  href={link.href}
                  className="nav-link px-3 rounded-pill"
                  style={{
                    color: isActive(link.href) ? '#1e1b2e' : 'rgba(255,255,255,0.85)',
                    background: isActive(link.href) ? '#fff' : 'transparent',
                    fontWeight: 600,
                    transition: 'all 0.15s ease',
                  }}
                >
                  {link.label}
                </Link>
              </li>
            ))}

            {role === 'admin' && (
              <li className="nav-item">
                <Link
                  href="/events"
                  className="nav-link px-3 rounded-pill"
                  style={{
                    color: isActive('/events') ? '#1e1b2e' : 'rgba(255,255,255,0.85)',
                    background: isActive('/events') ? '#fff' : 'transparent',
                    fontWeight: 600,
                    transition: 'all 0.15s ease',
                  }}
                >
                  Events
                </Link>
              </li>
            )}

            {role && (
              <li className="nav-item ms-lg-2 mt-2 mt-lg-0">
                <span
                  className="badge rounded-pill text-uppercase"
                  style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.7rem', letterSpacing: '0.04em' }}
                >
                  {role}
                </span>
              </li>
            )}

            <li className="nav-item mt-2 mt-lg-0 ms-lg-3">
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="btn btn-sm w-100"
                style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', fontWeight: 600 }}
              >
                {loggingOut ? 'Logging out…' : 'Logout'}
              </button>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}
