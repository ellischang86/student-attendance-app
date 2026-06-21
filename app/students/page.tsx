'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';

type Student = {
  student_id?: number;
  full_name: string;
  nickname: string;
  birthdate: string;
  address: string;
  active_nlk: boolean;
};

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<Student>({
    full_name: '',
    nickname: '',
    birthdate: '',
    address: '',
    active_nlk: true,
  });
  const [editingId, setEditingId] = useState<number | null>(null);

  const fetchStudents = async () => {
    const res = await fetch('/api/students');
    const data = await res.json();
    setStudents(data);
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const payload = {
      full_name: form.full_name,
      nickname: form.nickname,
      birthdate: form.birthdate || null,
      address: form.address,
      active_nlk: form.active_nlk ? 1 : 0,
    };

    if (editingId) {
      await fetch('/api/students', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: editingId, ...payload }),
      });
    } else {
      await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }

    setForm({ full_name: '', nickname: '', birthdate: '', address: '', active_nlk: true });
    setEditingId(null);
    fetchStudents();
  };

  const handleEdit = (student: Student) => {
    setForm({
      full_name: student.full_name || '',
      nickname: student.nickname || '',
      birthdate: student.birthdate || '',
      address: student.address || '',
      active_nlk: student.active_nlk || false,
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
      setEditingId(null);
      setForm({ full_name: '', nickname: '', birthdate: '', address: '', active_nlk: true });
    }

    fetchStudents();
  };

  const filteredStudents = students.filter((student) => {
    const keyword = search.toLowerCase();
    return (
      student.nickname?.toLowerCase().includes(keyword) ||
      student.full_name?.toLowerCase().includes(keyword)
    );
  });

  return (
    <>
      <Navbar />

      <div className="container mt-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h2>Students</h2>
            <p className="text-muted mb-0">Add, update, and delete students from the students table.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mb-4">
          <div className="row g-2">
            <div className="col-md-4">
              <input
                className="form-control"
                placeholder="Full Name"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                required
              />
            </div>
            <div className="col-md-3">
              <input
                className="form-control"
                placeholder="Nickname"
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              />
            </div>
            <div className="col-md-2">
              <input
                type="date"
                className="form-control"
                value={form.birthdate}
                onChange={(e) => setForm({ ...form, birthdate: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <input
                className="form-control"
                placeholder="Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          <div className="form-check form-switch mt-3">
            <input
              className="form-check-input"
              type="checkbox"
              id="activeToggle"
              checked={form.active_nlk}
              onChange={(e) => setForm({ ...form, active_nlk: e.target.checked })}
            />
            <label className="form-check-label" htmlFor="activeToggle">
              Active student
            </label>
          </div>

          <button className="btn btn-primary mt-3">
            {editingId ? 'Update Student' : 'Add Student'}
          </button>
        </form>

        <div className="row mb-3">
          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Search by nickname or full name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-bordered align-middle">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>No</th>
                <th>Nickname</th>
                <th>Full Name</th>
                <th>Birthdate</th>
                <th>Address</th>
                <th>Status</th>
                <th style={{ width: '150px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-4">
                    No students found.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, index) => (
                  <tr key={student.student_id}>
                    <td>{index + 1}</td>
                    <td>{student.nickname}</td>
                    <td>{student.full_name}</td>
                    <td>{student.birthdate || '-'}</td>
                    <td>{student.address || '-'}</td>
                    <td>
                      <span className={
                        student.active_nlk
                          ? 'badge bg-success'
                          : 'badge bg-secondary'
                      }>
                        {student.active_nlk ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-warning me-2"
                        onClick={() => handleEdit(student)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => student.student_id && handleDelete(student.student_id)}
                      >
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
    </>
  );
}
