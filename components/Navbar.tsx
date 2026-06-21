'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function Navbar() {
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const res = await fetch('/api/me');
      const data = await res.json();
      if (data.user) {
        setRole(data.user.role);
      }
    };

    fetchUser();
  }, []);

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    router.push('/');
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark">
      <div className="container">
        <Link href="/dashboard" className="navbar-brand">
          Attendance App
        </Link>

        <div className="collapse navbar-collapse">
          <ul className="navbar-nav ms-auto">
            <li className="nav-item">
              <Link href="/dashboard" className="nav-link">Dashboard</Link>
            </li>

            <li className="nav-item">
              <Link href="/attendance" className="nav-link">Attendance</Link>
            </li>

            <li className="nav-item">
              <Link href="/students" className="nav-link">Students</Link>
            </li>

            <li className="nav-item">
              <Link href="/classes" className="nav-link">Classes</Link>
            </li>

            {/* ✅ Only show if admin */}
            {role === 'admin' && (
              <li className="nav-item">
                <Link href="/events" className="nav-link">Events</Link>
              </li>
            )}

            <li className="nav-item">
              <button onClick={handleLogout} className="btn btn-danger ms-3">
                Logout
              </button>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}