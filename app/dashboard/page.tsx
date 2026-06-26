'use client';

import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type QuickLink = {
  href: string;
  title: string;
  description: string;
  icon: JSX.Element;
  adminOnly?: boolean;
};

const ICONS = {
  attendance: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9h18" strokeLinecap="round" />
      <path d="M8 2v4M16 2v4" strokeLinecap="round" />
      <path d="M8 14l2.5 2.5L16 11" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  students: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5" strokeLinecap="round" />
    </svg>
  ),
  classes: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 19.5V6a2 2 0 012-2h11.5v15.5H6a2 2 0 00-2 2z" />
      <path d="M8 7h8M8 11h8" strokeLinecap="round" />
    </svg>
  ),
  events: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
      <circle cx="9" cy="14.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="14.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  ),
};

export default function Dashboard() {
  const [role, setRole] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setRole(data.user.role);
          setFullName(data.user.full_name ?? null);
        }
      })
      .catch(() => {});
  }, []);

  const links: QuickLink[] = [
    {
      href: '/attendance',
      title: 'Attendance',
      description: 'Check students in and out for today\u2019s schedule.',
      icon: ICONS.attendance,
    },
    {
      href: '/students',
      title: 'Students',
      description: 'View and manage student records.',
      icon: ICONS.students,
    },
    {
      href: '/classes',
      title: 'Classes',
      description: 'Manage the list of classes.',
      icon: ICONS.classes,
    },
    {
      href: '/events',
      title: 'Events',
      description: 'Create events, groups, and take event attendance.',
      icon: ICONS.events,
      adminOnly: true,
    },
  ];

  const visibleLinks = links.filter((l) => !l.adminOnly || role === 'admin');

  return (
    <>
      <Navbar />
      <div className="page-shell">
        <div className="container py-4">
          <div className="page-header">
            <h2>{fullName ? `Welcome back, ${fullName}` : 'Welcome back'}</h2>
            <p>Here&rsquo;s what you can do today.</p>
          </div>

          <div className="row g-3">
            {visibleLinks.map((link) => (
              <div className="col-12 col-sm-6 col-lg-3" key={link.href}>
                <Link href={link.href} className="quick-link-card">
                  <div className="quick-link-icon">{link.icon}</div>
                  <h5 className="mb-1">{link.title}</h5>
                  <p className="mb-0 text-muted small">{link.description}</p>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
