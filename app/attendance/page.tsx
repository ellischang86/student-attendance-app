'use client';

import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import Navbar from '@/components/Navbar';
import { useToast } from '@/components/ToastProvider';

type Student = {
  student_id: number;
  full_name: string;
  nickname: string | null;
  birthdate: string | null;
  active_nlk: boolean;
  class_id: number | null;
  class_name: string | null;
  status: 'NOT_YET' | 'IN' | 'OUT';
  time_in: string | null;
  time_out: string | null;
};

type ClassOption = { class_id: number; class_name: string };

type EditableField = 'nickname' | 'full_name' | 'class_id' | 'birthdate';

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
  const [includeInactive, setIncludeInactive] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);

  // ----- Quick add -----
  const [quickAdd, setQuickAdd] = useState({ nickname: '', class_id: '', full_name: '', birthdate: '' });
  const [addingStudent, setAddingStudent] = useState(false);

  // ----- Inline cell editing -----
  const [editing, setEditing] = useState<{ studentId: number; field: EditableField } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const skipBlurCommitRef = useRef(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        schedule,
        date: selectedDate,
        includeInactive: includeInactive ? '1' : '0',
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
  }, [schedule, includeInactive, selectedDate]);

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
      if (action === 'IN') showToast(`${name} checked in`, 'success');
      else if (action === 'OUT') showToast(`${name} checked out`, 'success');
      else showToast(`${name} reset`, 'info');

      await loadStudents();
    } catch {
      showToast('Action failed.', 'error');
    } finally {
      setPendingId(null);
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
      setQuickAdd({ nickname: '', class_id: '', full_name: '', birthdate: '' });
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
    if (!q) return students;
    return students.filter((s) => {
      return (
        s.full_name?.toLowerCase().includes(q) ||
        s.nickname?.toLowerCase().includes(q) ||
        s.class_name?.toLowerCase().includes(q)
      );
    });
  }, [students, search]);

  const stats = useMemo(() => {
    const inCount = students.filter((s) => s.status === 'IN').length;
    const outCount = students.filter((s) => s.status === 'OUT').length;
    const pending = students.length - inCount - outCount;
    return { total: students.length, inCount, outCount, pending };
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

  return (
    <>
      <Navbar />
      <div className="page-shell">
        <div className="container py-4">

          {/* Page title */}
          {/* <div className="page-header">
            <h2>Attendance</h2>
          </div> */}

          {/* Quick add row */}
          <form onSubmit={handleQuickAdd} className="card-modern p-3 mb-4">
            <div className="row g-2 align-items-end">
              <div className="col-6 col-md-3">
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
              <div className="col-7 col-md-4">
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

          {/* Toolbar: search + date + schedule tabs + inactive toggle — all directly above the table */}
          <div
            className="card-modern px-3 py-2 mb-0 d-flex flex-wrap align-items-center gap-3"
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

            {/* Schedule tabs */}
            <div className="segmented-tabs">
              {SCHEDULES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={schedule === s ? 'active' : ''}
                  onClick={() => setSchedule(s)}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Inactive toggle */}
            <div className="form-check mb-0 ms-auto">
              <input
                className="form-check-input"
                type="checkbox"
                id="includeInactive"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
              />
              <label className="form-check-label small text-muted" htmlFor="includeInactive">
                Show inactive
              </label>
            </div>

            {/* Stats inline with toolbar */}
            <span className="small text-muted d-none d-lg-inline" style={{ whiteSpace: 'nowrap' }}>
              Total: <strong className="text-body">{stats.total}</strong>
              {' · '}In: <strong className="text-success">{stats.inCount}</strong>
              {' · '}Out: <strong style={{ color: 'var(--accent-dark)' }}>{stats.outCount}</strong>
              {' · '}Pending: <strong className="text-body">{stats.pending}</strong>
            </span>
          </div>

          {/* Table — flush against toolbar (shared border) */}
          <div className="table-modern" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nickname</th>
                    <th>Full Name</th>
                    <th>Class</th>
                    <th>Birth Date</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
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
                        <td>{renderEditableBirthdate(s)}</td>
                        <td>
                          {s.status === 'IN' && <span className="status-pill status-in">In</span>}
                          {s.status === 'OUT' && <span className="status-pill status-out">Out</span>}
                          {s.status === 'NOT_YET' && <span className="status-pill status-pending">Not yet</span>}
                        </td>
                        <td>
                          <div className="d-flex justify-content-end gap-2">
                            {s.status === 'NOT_YET' && (
                              <button
                                className="btn btn-sm btn-primary"
                                disabled={pendingId === s.student_id}
                                onClick={() => handleAction(s, 'IN')}
                              >
                                Check In
                              </button>
                            )}
                            {s.status === 'IN' && (
                              <>
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  disabled={pendingId === s.student_id}
                                  onClick={() => handleAction(s, 'OUT')}
                                >
                                  Check Out
                                </button>
                                <button
                                  className="btn btn-sm btn-link text-muted"
                                  disabled={pendingId === s.student_id}
                                  onClick={() => handleAction(s, 'CANCEL')}
                                  title="Undo check-in"
                                >
                                  Undo
                                </button>
                              </>
                            )}
                            {s.status === 'OUT' && (
                              <button
                                className="btn btn-sm btn-link text-muted"
                                disabled={pendingId === s.student_id}
                                onClick={() => handleAction(s, 'CANCEL')}
                                title="Reset attendance"
                              >
                                Reset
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
