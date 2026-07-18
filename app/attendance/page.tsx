'use client';

import { useEffect, useMemo, useState, useCallback, useRef } from 'react';

import { useToast } from '@/components/ToastProvider';

type Student = {
  student_id: number;
  full_name: string;
  nickname: string | null;
  birthdate: string | null;
  active_nlk: boolean;
  member_type: 'yes' | 'no';
  class_id: number | null;
  class_name: string | null;
  status: 'NOT_YET' | 'IN' | 'OUT';
  time_in: string | null;
  time_out: string | null;
};

type ClassOption = { class_id: number; class_name: string };

type EditableField = 'nickname' | 'full_name' | 'class_id' | 'birthdate' | 'member_type';

const SCHEDULES = ['10AM', '4PM'] as const;

function formatTime(value: string | null) {
  if (!value) return '\u2014';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '\u2014';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function displayName(s: Student) {
  return s.nickname && s.nickname.trim() ? s.nickname : s.full_name;
}

export default function AttendancePage() {
  const { showToast } = useToast();

  const [schedule, setSchedule] = useState<(typeof SCHEDULES)[number]>('10AM');
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [activeOnly, setActiveOnly] = useState(true);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NOT_YET' | 'IN' | 'OUT'>('ALL');
  const [memberFilter, setMemberFilter] = useState<'ALL' | 'yes' | 'no'>('ALL');
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);

  // ----- Quick add -----
  const [quickAdd, setQuickAdd] = useState({ nickname: '', class_id: '', full_name: '', birthdate: '', member_type: 'yes' as 'yes' | 'no' });
  const [addingStudent, setAddingStudent] = useState(false);

  // ----- Inline cell editing -----
  const [editing, setEditing] = useState<{ studentId: number; field: EditableField } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const skipBlurCommitRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target as Node)) {
        setActionsMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedule, activeOnly, selectedDate]);

  const loadClasses = useCallback(async () => {
    try {
      const res = await fetch('/api/classes');
      const data = await res.json();
      setClasses(data);
    } catch {
      // class dropdown just stays empty
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  // ---------------------------------------------------------------------
  // Attendance actions
  // ---------------------------------------------------------------------
  const handleAction = async (student: Student, action: 'IN' | 'OUT' | 'CANCEL') => {
    setPendingId(student.student_id);
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: student.student_id, schedule, date: selectedDate, action }),
      });
      const data = await res.json();

      if (!data.success) {
        showToast(data.message || 'Action failed.', 'error');
        return;
      }

      const name = displayName(student);
      if (action === 'IN') {
        showToast(`${name} checked in`, 'success');
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (action === 'OUT') showToast(`${name} checked out`, 'success');
      else showToast(`${name} reset`, 'info');

      await loadStudents();
    } catch {
      showToast('Action failed.', 'error');
    } finally {
      setPendingId(null);
    }
  };

  // ---------------------------------------------------------------------
  // Bulk actions
  // ---------------------------------------------------------------------
  const handleBulkAction = async (action: 'OUT' | 'CANCEL') => {
    const targets = action === 'OUT'
      ? students.filter((s) => s.status === 'IN')
      : students.filter((s) => s.status === 'IN' || s.status === 'OUT');

    if (targets.length === 0) {
      showToast('No students to update.', 'info');
      return;
    }

    try {
      await Promise.all(
        targets.map((s) =>
          fetch('/api/attendance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: s.student_id, schedule, date: selectedDate, action }),
          })
        )
      );
      showToast(
        action === 'OUT'
          ? `${targets.length} student(s) checked out`
          : `${targets.length} student(s) reset`,
        'success'
      );
      await loadStudents();
    } catch {
      showToast('Bulk action failed.', 'error');
    } finally {
      setActionsMenuOpen(false);
    }
  };

  // ---------------------------------------------------------------------
  // Quick add
  // ---------------------------------------------------------------------
  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingStudent(true);
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: quickAdd.nickname.trim() || null,
          class_id: quickAdd.class_id ? Number(quickAdd.class_id) : null,
          full_name: quickAdd.full_name.trim() || null,
          birthdate: quickAdd.birthdate || null,
          active_nlk: 1,
          member_type: quickAdd.member_type,
        }),
      });
      const data = await res.json();

      if (!data.success) {
        showToast(data.message || 'Could not add student.', 'error');
        return;
      }

      showToast(
        `${quickAdd.nickname.trim() || quickAdd.full_name.trim() || 'Student'} added`,
        'success'
      );
      setQuickAdd({ nickname: '', class_id: '', full_name: '', birthdate: '', member_type: 'yes' });
      await loadStudents();
    } catch {
      showToast('Could not add student.', 'error');
    } finally {
      setAddingStudent(false);
    }
  };

  // ---------------------------------------------------------------------
  // Inline cell editing
  // ---------------------------------------------------------------------
  const startEdit = (student: Student, field: EditableField) => {
    let current = '';
    if (field === 'nickname') current = student.nickname || '';
    else if (field === 'full_name') current = student.full_name || '';
    else if (field === 'birthdate') current = student.birthdate ? student.birthdate.slice(0, 10) : '';
    else if (field === 'class_id') current = student.class_id ? String(student.class_id) : '';
    else if (field === 'member_type') current = student.member_type || 'yes';

    setEditing({ studentId: student.student_id, field });
    setEditValue(current);
  };

  const cancelEdit = () => {
    skipBlurCommitRef.current = true;
    setEditing(null);
    setEditValue('');
  };

  const commitEdit = async (studentId: number, field: EditableField, rawValue: string) => {
    if (field === 'full_name' && !rawValue.trim()) {
      showToast('Full name cannot be empty.', 'error');
      setEditing(null);
      return;
    }

    let valueToSend: string | number | null = rawValue;
    if (field === 'class_id') valueToSend = rawValue ? Number(rawValue) : null;
    if (field === 'birthdate') valueToSend = rawValue || null;
    if (field === 'member_type') valueToSend = rawValue || 'yes';

    setSavingEdit(true);
    try {
      const res = await fetch('/api/students', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: studentId, [field]: valueToSend }),
      });
      const data = await res.json();

      if (!data.success) {
        showToast(data.message || 'Could not save change.', 'error');
      } else {
        showToast('Saved', 'success');
        await loadStudents();
      }
    } catch {
      showToast('Could not save change.', 'error');
    } finally {
      setSavingEdit(false);
      setEditing(null);
    }
  };

  const onBlurCommit = (studentId: number, field: EditableField, value: string) => {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }
    commitEdit(studentId, field, value);
  };

  // ---------------------------------------------------------------------
  // Derived data
  // ---------------------------------------------------------------------
 const filtered = useMemo(() => {
  const q = search.trim().toLowerCase();
  return students.filter((s) => {
    const matchesSearch =
      !q ||
      s.full_name?.toLowerCase().includes(q) ||
      s.nickname?.toLowerCase().includes(q);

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
      memberCount: memberGroup.length,
      nonMemberCount: nonMemberGroup.length,
      members: summarize(memberGroup),
      nonMembers: summarize(nonMemberGroup),
    };
  }, [students]);

  // ---------------------------------------------------------------------
  // Editable cell renderer
  // ---------------------------------------------------------------------
  const renderEditableText = (student: Student, field: 'nickname' | 'full_name', value: string | null) => {
    const isEditing = editing?.studentId === student.student_id && editing.field === field;

    if (isEditing) {
      return (
        <input
          autoFocus
          type="text"
          className="form-control form-control-sm editable-cell-input"
          value={editValue}
          disabled={savingEdit}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={(e) => onBlurCommit(student.student_id, field, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') cancelEdit();
          }}
        />
      );
    }

    return (
      <span
        className="editable-cell"
        title="Double-click to edit"
        onDoubleClick={() => startEdit(student, field)}
      >
        {value || <span className="text-muted">{'\u2014'}</span>}
      </span>
    );
  };

  const renderEditableBirthdate = (student: Student) => {
    const isEditing = editing?.studentId === student.student_id && editing.field === 'birthdate';

    if (isEditing) {
      return (
        <input
          autoFocus
          type="date"
          className="form-control form-control-sm editable-cell-input"
          value={editValue}
          disabled={savingEdit}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={(e) => onBlurCommit(student.student_id, 'birthdate', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') cancelEdit();
          }}
        />
      );
    }

    const display = student.birthdate
      ? new Date(student.birthdate).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : null;

    return (
      <span
        className="editable-cell"
        title="Double-click to edit"
        onDoubleClick={() => startEdit(student, 'birthdate')}
      >
        {display || <span className="text-muted">{'\u2014'}</span>}
      </span>
    );
  };

  const renderEditableClass = (student: Student) => {
    const isEditing = editing?.studentId === student.student_id && editing.field === 'class_id';

    if (isEditing) {
      return (
        <select
          autoFocus
          className="form-select form-select-sm editable-cell-input"
          value={editValue}
          disabled={savingEdit}
          onChange={(e) => {
            setEditValue(e.target.value);
            commitEdit(student.student_id, 'class_id', e.target.value);
          }}
          onBlur={(e) => onBlurCommit(student.student_id, 'class_id', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancelEdit();
          }}
        >
          <option value="">No class</option>
          {classes.map((c) => (
            <option key={c.class_id} value={c.class_id}>
              {c.class_name}
            </option>
          ))}
        </select>
      );
    }

    return (
      <span
        className="editable-cell"
        title="Double-click to edit"
        onDoubleClick={() => startEdit(student, 'class_id')}
      >
        {student.class_name || <span className="text-muted">{'\u2014'}</span>}
      </span>
    );
  };

  const renderEditableMemberType = (student: Student) => {
    const isEditing = editing?.studentId === student.student_id && editing.field === 'member_type';

    if (isEditing) {
      return (
        <select
          autoFocus
          className="form-select form-select-sm editable-cell-input"
          value={editValue}
          disabled={savingEdit}
          onChange={(e) => {
            setEditValue(e.target.value);
            commitEdit(student.student_id, 'member_type', e.target.value);
          }}
          onBlur={(e) => onBlurCommit(student.student_id, 'member_type', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancelEdit();
          }}
        >
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      );
    }

    return (
      <span
        className="editable-cell"
        title="Double-click to edit"
        onDoubleClick={() => startEdit(student, 'member_type')}
      >
        {student.member_type === 'yes' ? 'Yes' : 'No'}
      </span>
    );
  };

  return (
    <>
      <div className="page-shell">
        <div className="container pt-2 pb-4">

          {/* Page title */}
          {/* <div className="page-header">
            <h2>Attendance</h2>
          </div> */}

          {/* Quick add row */}
          <form onSubmit={handleQuickAdd} className="card-modern p-3 mb-4">
            <div className="row g-2 align-items-end">
              <div className="col-6 col-md-2">
                <label className="form-label small text-muted mb-1">Nickname</label>
                <input
                  className="form-control form-control-sm"
                  placeholder="Nickname"
                  value={quickAdd.nickname}
                  onChange={(e) => setQuickAdd({ ...quickAdd, nickname: e.target.value })}
                />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small text-muted mb-1">Class</label>
                <select
                  className="form-select form-select-sm"
                  value={quickAdd.class_id}
                  onChange={(e) => setQuickAdd({ ...quickAdd, class_id: e.target.value })}
                >
                  <option value="">No class</option>
                  {classes.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.class_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small text-muted mb-1">Member Type</label>
                <select
                  className="form-select form-select-sm"
                  value={quickAdd.member_type}
                  onChange={(e) => setQuickAdd({ ...quickAdd, member_type: e.target.value as 'yes' | 'no' })}
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div className="col-7 col-md-3">
                <label className="form-label small text-muted mb-1">Full Name</label>
                <input
                  className="form-control form-control-sm"
                  placeholder="Full name (optional)"
                  value={quickAdd.full_name}
                  onChange={(e) => setQuickAdd({ ...quickAdd, full_name: e.target.value })}
                />
              </div>
              <div className="col-5 col-md-2">
                <label className="form-label small text-muted mb-1">Birth Date</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={quickAdd.birthdate}
                  onChange={(e) => setQuickAdd({ ...quickAdd, birthdate: e.target.value })}
                />
              </div>
              <div className="col-12 col-md-1">
                <button className="btn btn-sm btn-primary w-100" disabled={addingStudent}>
                  {addingStudent ? '…' : 'Add'}
                </button>
              </div>
            </div>
          </form>

          <div className="d-flex justify-content-between align-items-center mb-2 px-1" style={{ flexWrap: 'wrap', gap: '8px' }}>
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
            className="card-modern px-3 py-2 mb-0 d-flex align-items-center flex-wrap"
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottom: 'none', gap: '8px', width: '100%' }}
          >
            {/* Search */}
            <div className="search-box flex-shrink-0" style={{ flex: '1 1 260px', minWidth: 220, maxWidth: 360, width: '100%' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                className="form-control form-control-sm"
                placeholder="Search nickname or full name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Date picker */}
            <input
              id="attendanceDate"
              type="date"
              className="form-control form-control-sm flex-shrink-0"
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

            {/* Inactive toggle */}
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

          </div>

          {/* Table — flush against toolbar (shared border) */}
          <div className="table-modern" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            <div className="table-responsive-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nickname</th>
                    <th>Full Name</th>
                    <th>Class</th>
                    <th>Member</th>
                    <th>Birth Date</th>
                    <th style={{ minWidth: 140, width: 140 }}>Status</th>
                    <th className="text-end" style={{ width: 110, minWidth: 110 }}>
                      <div className="dropdown d-inline-block position-relative" ref={actionsMenuRef}>
                        <button
                          type="button"
                          className="btn btn-link p-0 text-muted small fw-semibold"
                          style={{ cursor: 'pointer', userSelect: 'none' }}
                          onClick={() => setActionsMenuOpen((open) => !open)}
                          aria-expanded={actionsMenuOpen}
                        >
                          Actions
                        </button>
                        {actionsMenuOpen && (
                          <ul className="dropdown-menu dropdown-menu-end shadow-sm show" style={{ display: 'block', position: 'absolute', right: 0, top: 'calc(100% + 4px)' }}>
                            <li>
                              <button
                                type="button"
                                className="dropdown-item small"
                                onClick={() => handleBulkAction('OUT')}
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="me-2">
                                  <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                                  <circle cx="12" cy="12" r="9" />
                                </svg>
                                Bulk Check Out
                              </button>
                            </li>
                            <li>
                              <button
                                type="button"
                                className="dropdown-item small"
                                onClick={() => handleBulkAction('CANCEL')}
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="me-2">
                                  <path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0" strokeLinecap="round" />
                                  <path d="M9 9l6 6M15 9l-6 6" strokeLinecap="round" />
                                </svg>
                                Bulk Reset
                              </button>
                            </li>
                          </ul>
                        )}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading &&
                    Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 6 }).map((__, j) => (
                          <td key={j}>
                            <div className="skeleton-row" />
                          </td>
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
                    filtered.map((s) => (
                      <tr key={s.student_id} className={s.status === 'IN' ? 'row-present' : ''}>
                        <td className="fw-semibold">
                          {renderEditableText(s, 'nickname', s.nickname)}
                          {!s.active_nlk && (
                            <span className="badge bg-secondary-subtle text-secondary ms-2 fw-normal">
                              inactive
                            </span>
                          )}
                        </td>
                        <td>{renderEditableText(s, 'full_name', s.full_name)}</td>
                        <td>{renderEditableClass(s)}</td>
                        <td>{renderEditableMemberType(s)}</td>
                        <td>{renderEditableBirthdate(s)}</td>
                        <td>
                          {s.status === 'IN' && <span className="status-pill status-in">In</span>}
                          {s.status === 'OUT' && <span className="status-pill status-out">Out</span>}
                          {s.status === 'NOT_YET' && <span className="status-pill status-pending">Not yet</span>}
                        </td>
                        <td className="text-end" style={{ width: 110, minWidth: 110 }}>
                          <div className="d-flex justify-content-end gap-0 align-items-center" style={{ whiteSpace: 'nowrap' }}>
                            {s.status === 'NOT_YET' && (
                              <button
                                className="btn btn-sm btn-primary"
                                disabled={pendingId === s.student_id}
                                onClick={() => handleAction(s, 'IN')}
                              >
                                IN
                              </button>
                            )}
                            {s.status === 'IN' && (
                              <>
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  disabled={pendingId === s.student_id}
                                  onClick={() => handleAction(s, 'OUT')}
                                >
                                  OUT
                                </button>
                                <button
                                  className="btn btn-sm btn-link text-muted p-1"
                                  disabled={pendingId === s.student_id}
                                  onClick={() => handleAction(s, 'CANCEL')}
                                  title="Reset attendance"
                                  aria-label="Reset attendance"
                                  style={{ lineHeight: 1 }}
                                >
                                  ↺
                                </button>
                              </>
                            )}
                            {s.status === 'OUT' && (
                              <button
                                className="btn btn-sm btn-link text-muted p-1"
                                disabled={pendingId === s.student_id}
                                onClick={() => handleAction(s, 'CANCEL')}
                                title="Reset attendance"
                                aria-label="Reset attendance"
                                style={{ lineHeight: 1 }}
                              >
                                ↺
                              </button>
                            )}
                          </div>
                        </td>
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
