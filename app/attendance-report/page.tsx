'use client';

import { useEffect, useMemo, useState, useCallback, useRef } from 'react';

import { useToast } from '@/components/ToastProvider';

type Student = {
  student_id: number;
  full_name: string;
  nickname: string | null;
  class_name: string | null;
  member_type: 'yes' | 'no';
  status: 'NOT_YET' | 'IN' | 'OUT';
  time_in: string | null;
  time_out: string | null;
};

const SCHEDULES = ['10AM', '4PM'] as const;

function formatTime(value: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function AttendanceReportPage() {
  const { showToast } = useToast();

  const [schedule, setSchedule] = useState<(typeof SCHEDULES)[number]>('10AM');
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [activeOnly, setActiveOnly] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NOT_YET' | 'IN' | 'OUT'>('ALL');
  const [memberFilter, setMemberFilter] = useState<'ALL' | 'yes' | 'no'>('ALL');

  const printRef = useRef<HTMLDivElement>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        schedule,
        date: selectedDate,
        includeInactive: activeOnly ? '0' : '1',
      });
      const res = await fetch(`/api/attendance?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.students);
      } else {
        showToast(data.message || 'Failed to load attendance.', 'error');
      }
    } catch {
      showToast('Failed to load attendance.', 'error');
    } finally {
      setLoading(false);
    }
  }, [schedule, activeOnly, selectedDate]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !q ||
        s.full_name?.toLowerCase().includes(q) ||
        s.nickname?.toLowerCase().includes(q) ||
        s.class_name?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const matchesMember = memberFilter === 'ALL' || s.member_type === memberFilter;
      return matchesSearch && matchesStatus && matchesMember;
    });
  }, [students, search, statusFilter, memberFilter]);

  const stats = useMemo(() => {
    const summarize = (group: Student[]) => {
      const inCount = group.filter((s) => s.status === 'IN').length;
      const outCount = group.filter((s) => s.status === 'OUT').length;
      const pending = group.length - inCount - outCount;
      return { total: group.length, inCount, outCount, pending };
    };

    const allStats = summarize(students);
    const memberGroup = students.filter((s) => s.member_type === 'yes');
    const nonMemberGroup = students.filter((s) => s.member_type === 'no');

    return {
      total: allStats.total,
      inCount: allStats.inCount,
      outCount: allStats.outCount,
      pending: allStats.pending,
      members: summarize(memberGroup),
      nonMembers: summarize(nonMemberGroup),
    };
  }, [students]);

  // -------------------------------------------------------------------------
  // Export CSV
  // -------------------------------------------------------------------------
 const handleExportCSV = () => {
  const summary = [
    `"Date: ${selectedDate} | Schedule: ${schedule} | Present: ${stats.inCount} | Checked Out: ${stats.outCount}"`,
  ];

  const headers = ['No.', 'Nickname', 'Full Name', 'Class', 'Status', 'Time In', 'Time Out'];
  const rows = filtered.map((s, i) => [
    i + 1,
    s.nickname || '',
    s.full_name || '',
    s.class_name || '',
    s.status,
    formatTime(s.time_in),
    formatTime(s.time_out),
  ]);

  const csvContent = [
    summary,
    headers,
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `attendance-report-${selectedDate}-${schedule}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

  // -------------------------------------------------------------------------
  // Print
  // -------------------------------------------------------------------------
  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <div className="page-shell">
        <div className="container py-4" ref={printRef}>

          {/* Print-only header */}
          <div
            className="print-header mb-4"
            style={{ display: 'none' }}
          >
            <h4 className="mb-1">Attendance Report</h4>
            <p className="text-muted mb-0" style={{ fontSize: '0.9rem' }}>
              Date: <strong>{selectedDate}</strong>
              {' · '}Schedule: <strong>{schedule}</strong>
              {' · '}Present: <strong>{stats.inCount}</strong>
              {' · '}Checked Out: <strong>{stats.outCount}</strong>
            </p>
          </div>

          {/* Summary */}
          <div className="d-flex justify-content-between align-items-center mb-4 px-1 no-print" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <span className="small text-muted" style={{ whiteSpace: 'normal', lineHeight: 1.6 }}>
              <span className="me-2"><strong>All</strong></span>
              Total: <strong className="text-body">{stats.total}</strong>
              {' · '}In: <strong className="text-success">{stats.inCount}</strong>
              {' · '}Out: <strong style={{ color: 'var(--accent-dark)' }}>{stats.outCount}</strong>
              {' · '}Pending: <strong className="text-body">{stats.pending}</strong>
              <span className="mx-2">|</span>
              <span className="me-2"><strong>Members</strong></span>
              Total: <strong className="text-body">{stats.members.total}</strong>
              {' · '}In: <strong className="text-success">{stats.members.inCount}</strong>
              {' · '}Out: <strong style={{ color: 'var(--accent-dark)' }}>{stats.members.outCount}</strong>
              {' · '}Pending: <strong className="text-body">{stats.members.pending}</strong>
              <span className="mx-2">|</span>
              <span className="me-2"><strong>Non-members</strong></span>
              Total: <strong className="text-body">{stats.nonMembers.total}</strong>
              {' · '}In: <strong className="text-success">{stats.nonMembers.inCount}</strong>
              {' · '}Out: <strong style={{ color: 'var(--accent-dark)' }}>{stats.nonMembers.outCount}</strong>
              {' · '}Pending: <strong className="text-body">{stats.nonMembers.pending}</strong>
            </span>
          </div>

          {/* Toolbar */}
          <div
            className="card-modern px-3 py-2 mb-0 d-flex flex-wrap align-items-center gap-3 no-print"
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottom: 'none' }}
          >
            {/* Search */}
            <div className="search-box flex-grow-1" style={{ minWidth: 200, maxWidth: 320 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search name or class…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Date picker */}
            <input
              id="attendanceDate"
              type="date"
              className="form-control form-control-sm"
              style={{ width: 'auto' }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />

            {/* Status filter dropdown */}
            <select
              className="form-select form-select-sm flex-shrink-0"
              style={{ width: 'auto' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            >
              <option value="ALL">Status: All</option>
              <option value="NOT_YET">Not yet</option>
              <option value="IN">In</option>
              <option value="OUT">Out</option>
            </select>

            {/* Schedule dropdown */}
            <select
              className="form-select form-select-sm flex-shrink-0"
              style={{ width: 'auto' }}
              value={schedule}
              onChange={(e) => setSchedule(e.target.value as typeof schedule)}
            >
              {SCHEDULES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Membership filter */}
            <select
              className="form-select form-select-sm flex-shrink-0"
              style={{ width: 'auto' }}
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value as typeof memberFilter)}
            >
              <option value="ALL">Member: All</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>

            {/* Active toggle */}
            <div className="form-check mb-0 flex-shrink-0">
              <input
                className="form-check-input"
                type="checkbox"
                id="activeOnly"
                checked={activeOnly}
                onChange={(e) => setActiveOnly(e.target.checked)}
              />
              <label className="form-check-label small text-muted" htmlFor="activeOnly">
                Active only
              </label>
            </div>

            {/* Export & Print buttons */}
            <div className="d-flex gap-2 ms-auto">
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={handleExportCSV}
                title="Export as CSV"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="me-1">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="7 10 12 15 17 10" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="12" y1="15" x2="12" y2="3" strokeLinecap="round" />
                </svg>
                Export CSV
              </button>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={handlePrint}
                title="Print report"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="me-1">
                  <polyline points="6 9 6 2 18 2 18 9" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="6" y="14" width="12" height="8" rx="1" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Print
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="table-modern" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 48 }}>No.</th>
                    <th>Nickname</th>
                    <th>Full Name</th>
                    <th>Class</th>
                    <th>Time In</th>
                    <th>Time Out</th>
                  </tr>
                </thead>
                <tbody>
                  {loading &&
                    Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 6 }).map((__, j) => (
                          <td key={j}><div className="skeleton-row" /></td>
                        ))}
                      </tr>
                    ))}

                  {!loading && filtered.length === 0 && (
                    <tr>
                      <td colSpan={6}>
                        <div className="empty-state">
                          {search ? 'No students match your search.' : 'No students found.'}
                        </div>
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    filtered.map((s, index) => (
                      <tr key={s.student_id}>
                        <td className="text-muted">{index + 1}</td>
                        <td className="fw-semibold">{s.nickname || <span className="text-muted">—</span>}</td>
                        <td>{s.full_name}</td>
                        <td>{s.class_name || <span className="text-muted">—</span>}</td>
                        <td>{formatTime(s.time_in)}</td>
                        <td>{formatTime(s.time_out)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}