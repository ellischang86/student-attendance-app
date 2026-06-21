'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';

export default function Attendance() {
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchAttendance = async () => {
    setLoading(true);
    const res = await fetch(`/api/attendance`);
    const data = await res.json();
    setStudents(data.rows || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchAttendance();
  }, []);

  const handleAction = async (
    studentId: number,
    schedule: string,
    action: string
  ) => {
    await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_id: studentId,
        schedule,
        action,
      }),
    });

    fetchAttendance();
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
        <h4>Attendance</h4>
        <p className="text-muted">
          Normal attendance for all students
        </p>

        <div className="row mb-3">
          <div className="col-md-4">
            <input
              type="text"
              className="form-control"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="alert alert-info">Loading...</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-bordered align-middle">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nickname</th>
                  <th>Full Name</th>
                  <th>Class</th>
                  <th>Date of Birth</th>
                  <th>Schedule</th>
                  <th>Attend</th>
                  <th>Actions</th>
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
                      <td>{student.class_name}</td>
                      <td>{student.birthdate}</td>

                      {/* Schedule Buttons */}
                      <td>
                        {['10AM', '4PM'].map((sch) => (
                          <button
                            key={sch}
                            className={`btn btn-sm me-1 ${
                              student.schedule === sch
                                ? 'btn-primary'
                                : 'btn-outline-primary'
                            }`}
                            onClick={() =>
                              handleAction(
                                student.student_id,
                                sch,
                                'SET_SCHEDULE'
                              )
                            }
                          >
                            {sch}
                          </button>
                        ))}
                      </td>

                      {/* Attendance Status */}
                      <td>
                        <span
                          className={
                            student.status === 'IN'
                              ? 'badge bg-success'
                              : student.status === 'OUT'
                              ? 'badge bg-warning'
                              : 'badge bg-secondary'
                          }
                        >
                          {student.status || 'NO'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td>
                        <button
                          className="btn btn-success btn-sm me-2"
                          onClick={() =>
                            handleAction(
                              student.student_id,
                              student.schedule || '10AM',
                              student.status === 'IN' ? 'OUT' : 'IN'
                            )
                          }
                        >
                          {student.status === 'IN' ? 'OUT' : 'IN'}
                        </button>

                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            handleAction(
                              student.student_id,
                              student.schedule || '10AM',
                              'CANCEL'
                            )
                          }
                        >
                          CANCEL
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}