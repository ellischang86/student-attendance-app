'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';

export default function EventAttendancePage() {
  const { id } = useParams();
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  const filteredStudents = students.filter((s) => {
    const keyword = search.toLowerCase();

    return (
      s.nickname?.toLowerCase().includes(keyword) ||
      s.full_name?.toLowerCase().includes(keyword)
    );
  });

  const fetchData = async () => {
    const res = await fetch(`/api/events/${id}/attendance`);
    const data = await res.json();
    setStudents(data);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAction = async (studentId: number, action: string) => {
    await fetch(`/api/events/${id}/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_id: studentId,
        action,
      }),
    });

    fetchData(); // refresh table
  };

  return (
    <>
      <Navbar />

      <div className="container mt-4">
        <h2>Event Attendance</h2>.

        <input
        type="text"
        className="form-control mb-3"
        placeholder="Search by nickname or full name..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        />

        <table
            className="table table-bordered mt-3 align-middle"
            style={{ tableLayout: 'fixed', width: '100%' }}
        >
            <thead>
                <tr>
                    <th style={{ width: '50px' }}>No</th>
                    <th>Nickname</th>
                    <th>Full Name</th>
                    <th style={{ width: '120px' }}>Status</th>
                    <th style={{ width: '160px' }}>Actions</th>
                </tr>
            </thead>

            <tbody>
                {filteredStudents.length === 0 && (
                <tr>
                    <td colSpan={5} className="text-center">
                    No students found
                    </td>
                </tr>
                )}

                {filteredStudents.map((s, index) => (
                <tr
                    key={s.student_id}
                    className={s.status === 'Present' ? 'table-success' : ''}
                >
                    <td>{index + 1}</td>
                    <td>{s.nickname}</td>
                    <td>{s.full_name}</td>

                    {/* STATUS */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                        <span
                            className={
                            s.status === 'Present'
                                ? 'badge bg-success text-uppercase'
                                : 'badge bg-secondary text-uppercase'
                            }
                            style={{
                            fontSize: '0.875rem',
                            fontWeight: 600,
                            padding: '0.4em 0.6em'
                            }}
                        >
                            {s.status}
                        </span>
                    </td>

                    {/* ACTIONS */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                        {/* IN BUTTON */}
                        <button
                            className="btn btn-success btn-sm me-2"
                            disabled={s.status === 'Present'}
                            onClick={() => handleAction(s.student_id, 'IN')}
                        >
                            IN
                        </button>

                        {/* CANCEL BUTTON */}
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleAction(s.student_id, 'CANCEL')}
                        >
                            CANCEL
                        </button>
                    </td>
                </tr>
                ))}
            </tbody>
        </table>
      </div>
    </>
  );
}