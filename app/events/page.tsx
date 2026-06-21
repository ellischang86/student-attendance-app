'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';

export default function EventsPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [groups, setGroups] = useState<any>({});
  const [students, setStudents] = useState<any[]>([]);
  const [members, setMembers] = useState<any>({});
  const [searchInput, setSearchInput] = useState<any>({});
  const [showSuggestions, setShowSuggestions] = useState<any>({});

  const [form, setForm] = useState({
    event_name: '',
    event_description: '',
    event_date: '',
  });

  const [editingId, setEditingId] = useState<number | null>(null);

  // =============================
  // FETCH EVENTS
  // =============================
  const fetchEvents = async () => {
    const res = await fetch('/api/events');
    const data = await res.json();
    setEvents(data);

    data.forEach((e: any) => fetchGroups(e.event_id));
  };

  // =============================
  // FETCH GROUPS
  // =============================
  const fetchGroups = async (eventId: number) => {
    const res = await fetch(`/api/events/${eventId}/groups`);
    const data = await res.json();

    setGroups((prev: any) => ({
      ...prev,
      [eventId]: data,
    }));

    data.forEach((g: any) => fetchMembers(g.group_id));
  };

  // =============================
  // FETCH STUDENTS
  // =============================
  const fetchStudents = async () => {
    const res = await fetch('/api/students');
    const data = await res.json();
    setStudents(data);
  };

  // =============================
  // FETCH MEMBERS
  // =============================
  const fetchMembers = async (groupId: number) => {
    const res = await fetch(`/api/groups/${groupId}/members`);
    const data = await res.json();

    setMembers((prev: any) => ({
      ...prev,
      [groupId]: data,
    }));
  };

  useEffect(() => {
    fetchEvents();
    fetchStudents();
  }, []);

  // =============================
  // EVENT CRUD
  // =============================
  const handleSubmit = async (e: any) => {
    e.preventDefault();

    if (editingId) {
      await fetch(`/api/events/${editingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
    } else {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
    }

    setForm({ event_name: '', event_description: '', event_date: '' });
    setEditingId(null);
    fetchEvents();
  };

  const handleEdit = (event: any) => {
    setForm({
      event_name: event.event_name,
      event_description: event.event_description,
      event_date: event.event_date,
    });
    setEditingId(event.event_id);
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/events/${id}`, { method: 'DELETE' });
    fetchEvents();
  };

  // =============================
  // GROUP
  // =============================
  const addGroup = async (eventId: number) => {
    const name = prompt('Enter group name');
    if (!name) return;

    await fetch(`/api/events/${eventId}/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ group_name: name }),
    });

    fetchGroups(eventId);
  };

  const deleteGroup = async (groupId: number, eventId: number) => {
    await fetch(`/api/events/${eventId}/groups`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ group_id: groupId }),
    });

    fetchGroups(eventId);
  };

  // =============================
  // HELPER FUNCTIONS
  // =============================
  const getFilteredStudents = (groupId: number) => {
    const searchText = (searchInput[groupId] || '')?.toLowerCase() || '';
    if (!searchText) return [];

    // Get already added members
    const memberIds = members[groupId]?.map((m: any) => m.student_id) || [];

    return students.filter((s: any) => {
      if (!s) return false;
      
      const nickname = (s.nickname || '').toLowerCase();
      const fullName = (s.full_name || '').toLowerCase();
      const matchesSearch = nickname.includes(searchText) || fullName.includes(searchText);
      const notAlreadyAdded = !memberIds.includes(s.student_id);
      return matchesSearch && notAlreadyAdded;
    });
  };

  // =============================
  // MEMBERS
  // =============================
  const addMember = async (groupId: number, studentId: number, studentName: string) => {
    if (!studentId) return;

    await fetch(`/api/groups/${groupId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        group_id: groupId,
        student_id: studentId,
      }),
    });

    // Clear search input after adding
    setSearchInput({ ...searchInput, [groupId]: '' });
    setShowSuggestions({ ...showSuggestions, [groupId]: false });
    fetchMembers(groupId);
  };

  const removeMember = async (groupId: number, studentId: number) => {
    await fetch(`/api/groups/${groupId}/members`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        group_id: groupId,
        student_id: studentId,
      }),
    });

    fetchMembers(groupId);
  };

  // =============================
  // UI
  // =============================
  return (
    <>
      <Navbar />

      <div className="container mt-4">
        <h2>Event Management</h2>

        {/* FORM */}
        <form onSubmit={handleSubmit} className="mb-4">
          <input
            className="form-control mb-2"
            placeholder="Event Name"
            value={form.event_name}
            onChange={(e) =>
              setForm({ ...form, event_name: e.target.value })
            }
          />

          <textarea
            className="form-control mb-2"
            placeholder="Description"
            value={form.event_description}
            onChange={(e) =>
              setForm({ ...form, event_description: e.target.value })
            }
          />

          <input
            type="date"
            className="form-control mb-2"
            value={form.event_date}
            onChange={(e) =>
              setForm({ ...form, event_date: e.target.value })
            }
          />

          <button className="btn btn-primary">
            {editingId ? 'Update Event' : 'Add Event'}
          </button>
        </form>

        {/* EVENTS */}
        {events.map((e) => (
          <div key={e.event_id} className="card mb-3">
            <div className="card-body">
              <h5>{e.event_name}</h5>
              <p>{e.event_description}</p>
              <p>{e.event_date}</p>

              <a
                href={`/events/${e.event_id}/attendance`}
                className="btn btn-info btn-sm me-2"
              >
                Take Attendance
              </a>

              <button
                className="btn btn-warning btn-sm me-2"
                onClick={() => handleEdit(e)}
              >
                Edit
              </button>

              <button
                className="btn btn-danger btn-sm"
                onClick={() => handleDelete(e.event_id)}
              >
                Delete
              </button>

              {/* GROUP SECTION */}
              <div className="mt-4 border-top pt-3">

                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="mb-0">Groups</h6>

                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => addGroup(e.event_id)}
                  >
                    Add Group
                  </button>
                </div>

                {/* NO GROUP */}
                {(!groups[e.event_id] || groups[e.event_id].length === 0) && (
                  <p className="text-muted">No groups created</p>
                )}

                {/* GROUP LIST */}
                {groups[e.event_id]?.map((g: any) => (
                  <div key={g.group_id} className="card mb-2">
                    <div className="card-body p-2">

                      {/* GROUP HEADER */}
                      <div className="d-flex justify-content-between align-items-center">
                        <strong>{g.group_name}</strong>

                        <button
                          className="btn btn-outline-danger btn-sm"
                          onClick={() =>
                            deleteGroup(g.group_id, e.event_id)
                          }
                        >
                          Delete
                        </button>
                      </div>

                      {/* ADD MEMBER */}
                      <div className="mt-2 position-relative">
                        <div className="d-flex gap-2">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Search student by name or nickname..."
                            value={searchInput[g.group_id] || ''}
                            onChange={(e) => {
                              setSearchInput({
                                ...searchInput,
                                [g.group_id]: e.target.value,
                              });
                              setShowSuggestions({
                                ...showSuggestions,
                                [g.group_id]: e.target.value.length > 0,
                              });
                            }}
                            onFocus={() =>
                              setShowSuggestions({
                                ...showSuggestions,
                                [g.group_id]: searchInput[g.group_id]?.length > 0,
                              })
                            }
                          />
                        </div>

                        {/* SUGGESTIONS DROPDOWN */}
                        {showSuggestions[g.group_id] && getFilteredStudents(g.group_id).length > 0 && (
                          <div className="position-absolute bg-white border rounded mt-1" style={{ width: '100%', maxHeight: '200px', overflowY: 'auto', zIndex: 10 }}>
                            {getFilteredStudents(g.group_id).map((s: any) => (
                              <div
                                key={s.student_id}
                                className="p-2 border-bottom cursor-pointer"
                                style={{ cursor: 'pointer' }}
                                onClick={() =>
                                  addMember(g.group_id, s.student_id, s.nickname)
                                }
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.backgroundColor = '#f8f9fa')
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.backgroundColor = 'white')
                                }
                              >
                                <small>
                                  <strong>{s.nickname}</strong> - {s.full_name}
                                </small>
                              </div>
                            ))}
                          </div>
                        )}

                        {showSuggestions[g.group_id] && getFilteredStudents(g.group_id).length === 0 && searchInput[g.group_id] && (
                          <div className="position-absolute bg-white border rounded mt-1 p-2" style={{ width: '100%', zIndex: 10 }}>
                            <small className="text-muted">No matching students</small>
                          </div>
                        )}
                      </div>

                      {/* MEMBER LIST */}
                      <div className="mt-2">
                        {members[g.group_id]?.length === 0 && (
                          <p className="text-muted small mb-1">No members</p>
                        )}

                        {members[g.group_id]?.map((m: any) => (
                          <div
                            key={m.student_id}
                            className="d-flex justify-content-between align-items-center border rounded px-2 py-1 mb-1"
                          >
                            <span>
                              {m.nickname} - {m.full_name}
                            </span>

                            <button
                              className="btn btn-outline-danger btn-sm"
                              onClick={() =>
                                removeMember(g.group_id, m.student_id)
                              }
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>

                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}