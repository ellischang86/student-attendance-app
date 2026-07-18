'use client';

import { useEffect, useState } from 'react';

import { useToast } from '@/components/ToastProvider';

type Student = {
  student_id?: number;
  full_name: string;
  nickname: string;
  birthdate: string;
  address: string;
  active_nlk: boolean | number | string;
  member_type: 'yes' | 'no';
  class_id?: number | null;
  class_name?: string | null;
};

type MemberFilter = 'ALL' | 'yes' | 'no';
type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type ClassOption = { class_id: number; class_name: string };

export default function StudentsPage() {
  const { showToast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [search, setSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('ALL');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('ALL');
  const [form, setForm] = useState<Student>({
    full_name: '',
    nickname: '',
    birthdate: '',
    address: '',
    active_nlk: true,
    member_type: 'yes',
    class_id: null,
  });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [addingStudent, setAddingStudent] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');

  const fetchStudents = async () => {
    const res = await fetch('/api/students');
    const data = await res.json();
    setStudents(data);
  };

  const fetchClasses = async () => {
    try {
      const res = await fetch('/api/classes');
      const data = await res.json();
      setClasses(data);
    } catch {
      setClasses([]);
    }
  };

  useEffect(() => {
    fetchStudents();
    fetchClasses();
  }, []);

  const resetForm = () => {
    setForm({
      full_name: '',
      nickname: '',
      birthdate: '',
      address: '',
      active_nlk: true,
      member_type: 'yes',
      class_id: null,
    });
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAddingStudent(true);

    const payload = {
      full_name: form.full_name.trim() || null,
      nickname: form.nickname.trim() || null,
      birthdate: form.birthdate || null,
      address: form.address.trim() || null,
      active_nlk: form.active_nlk ? 1 : 0,
      member_type: form.member_type,
      class_id: form.class_id ? Number(form.class_id) : null,
    };

    try {
      const res = editingId
        ? await fetch('/api/students', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: editingId, ...payload }),
          })
        : await fetch('/api/students', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

      const data = await res.json();

      if (!data.success) {
        showToast(data.message || 'Could not save student.', 'error');
        return;
      }

      showToast(editingId ? 'Student updated' : 'Student added', 'success');
      resetForm();
      await fetchStudents();
    } catch {
      showToast('Could not save student.', 'error');
    } finally {
      setAddingStudent(false);
    }
  };

  const handleEdit = (student: Student) => {
    setForm({
      full_name: student.full_name || '',
      nickname: student.nickname || '',
      birthdate: student.birthdate || '',
      address: student.address || '',
      active_nlk: student.active_nlk || false,
      member_type: student.member_type || 'yes',
      class_id: student.class_id ?? null,
    });
    setEditingId(student.student_id || null);
  };

  const handleDelete = async (id: number) => {
    await fetch('/api/students', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: id }),
    });

    if (editingId === id) {
      resetForm();
    }

    fetchStudents();
  };

  const handleCsvImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setCsvFileName(file.name);
    setImportingCsv(true);

    try {
      const text = await file.text();
      const res = await fetch('/api/students/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText: text }),
      });
      const data = await res.json();

      if (!data.success) {
        showToast(data.message || 'Could not import students.', 'error');
        return;
      }

      showToast(data.message || 'Students imported', 'success');
      setTimeout(() => window.location.reload(), 300);
    } catch {
      showToast('Could not import students.', 'error');
    } finally {
      setImportingCsv(false);
      event.target.value = '';
    }
  };

  const isStudentActive = (student: Student) => {
    if (typeof student.active_nlk === 'boolean') return student.active_nlk;
    if (typeof student.active_nlk === 'number') return student.active_nlk === 1;
    if (typeof student.active_nlk === 'string') {
      const normalized = student.active_nlk.trim().toLowerCase();
      return normalized === '1' || normalized === 'true';
    }
    return Boolean(student.active_nlk);
  };

  const filteredStudents = students.filter((student) => {
    const keyword = search.toLowerCase();
    const matchesSearch =
      student.nickname?.toLowerCase().includes(keyword) ||
      student.full_name?.toLowerCase().includes(keyword);
    const matchesMember = memberFilter === 'ALL' || student.member_type === memberFilter;
    const matchesActive =
      activeFilter === 'ALL' ||
      (activeFilter === 'ACTIVE' ? isStudentActive(student) : !isStudentActive(student));

    return matchesSearch && matchesMember && matchesActive;
  });

  const summary = {
    members: students.filter((student) => student.member_type === 'yes').length,
    nonMembers: students.filter((student) => student.member_type === 'no').length,
    active: students.filter((student) => isStudentActive(student)).length,
    nonActive: students.filter((student) => !isStudentActive(student)).length,
  };

  const formatBirthdate = (value: string | null | undefined) => {
    if (!value) return '—';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="page-shell">
      <div className="container pt-2 pb-4">
        <form onSubmit={handleSubmit} className="card-modern p-3 mb-4">
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-2">
              <label className="form-label small text-muted mb-1">Nickname</label>
              <input
                className="form-control form-control-sm"
                placeholder="Nickname"
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small text-muted mb-1">Class</label>
              <select
                className="form-select form-select-sm"
                value={form.class_id ?? ''}
                onChange={(e) => setForm({ ...form, class_id: e.target.value ? Number(e.target.value) : null })}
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
                value={form.member_type}
                onChange={(e) => setForm({ ...form, member_type: e.target.value as 'yes' | 'no' })}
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
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>
            <div className="col-5 col-md-2">
              <label className="form-label small text-muted mb-1">Birth Date</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={form.birthdate}
                onChange={(e) => setForm({ ...form, birthdate: e.target.value })}
              />
            </div>
            <div className="col-12 col-md-1 d-flex flex-column gap-2">
              <button className="btn btn-sm btn-primary w-100" disabled={addingStudent}>
                {addingStudent ? '…' : editingId ? 'Update' : 'Add'}
              </button>
              {editingId ? (
                <button type="button" className="btn btn-sm btn-outline-secondary w-100" onClick={resetForm}>
                  Cancel
                </button>
              ) : null}
            </div>
          </div>

        </form>

        <div className="d-flex justify-content-between align-items-center mb-2 px-1" style={{ gap: '12px', flexWrap: 'wrap' }}>
          <span className="small text-muted" style={{ whiteSpace: 'nowrap' }}>
            Members: <strong className="text-body">{summary.members}</strong>
            {' · '}Non-members: <strong className="text-body">{summary.nonMembers}</strong>
            {' · '}Active: <strong className="text-body">{summary.active}</strong>
            {' · '}Non-active: <strong className="text-body">{summary.nonActive}</strong>
          </span>

          <div className="d-flex align-items-center gap-2">
            <label className="btn btn-sm btn-outline-primary mb-0" htmlFor="csv-import-input">
              {importingCsv ? 'Importing…' : 'Import CSV'}
            </label>
            <input id="csv-import-input" type="file" accept=".csv,text/csv" className="d-none" onChange={handleCsvImport} />
            {csvFileName ? <span className="small text-muted">{csvFileName}</span> : null}
          </div>
        </div>

        <div className="card-modern px-3 py-2 mb-3 d-flex align-items-center flex-wrap" style={{ gap: '8px', flexWrap: 'wrap', width: '100%' }}>
          <div className="search-box flex-shrink-0" style={{ flex: '1 1 260px', minWidth: 220, maxWidth: 360, width: '100%' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search nickname or full name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select form-select-sm flex-shrink-0"
            style={{ width: 'auto' }}
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value as ActiveFilter)}
          >
            <option value="ALL">Active: All</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <select
            className="form-select form-select-sm flex-shrink-0"
            style={{ width: 'auto' }}
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value as MemberFilter)}
          >
            <option value="ALL">Member: All</option>
            <option value="yes">Members only</option>
            <option value="no">Non-members only</option>
          </select>
        </div>

        <div className="small text-muted mt-2 mb-3">
          CSV format: <strong>full_name, nickname, birthdate, address, member_type, active_nlk, class_name</strong>
        </div>

        <div className="table-responsive-scroll">
          <table className="table table-bordered align-middle">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>No</th>
                <th>Nickname</th>
                <th>Full Name</th>
                <th>Birthdate</th>
                <th>Address</th>
                <th>Membership</th>
                <th>Status</th>
                <th style={{ width: '150px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    No students found.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, index) => (
                  <tr key={student.student_id}>
                    <td>{index + 1}</td>
                    <td>{student.nickname}</td>
                    <td>{student.full_name}</td>
                    <td>{formatBirthdate(student.birthdate)}</td>
                    <td>{student.address || '-'}</td>
                    <td>
                      <span className={`badge ${student.member_type === 'yes' ? 'bg-primary' : 'bg-secondary-subtle text-secondary'}`}>
                        {student.member_type === 'yes' ? 'Member' : 'Non-member'}
                      </span>
                    </td>
                    <td>
                      <span className={student.active_nlk ? 'badge bg-success' : 'badge bg-secondary'}>
                        {student.active_nlk ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-sm btn-warning me-2" onClick={() => handleEdit(student)}>
                        Edit
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => student.student_id && handleDelete(student.student_id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
