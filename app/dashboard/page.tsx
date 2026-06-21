import Navbar from '@/components/Navbar';

export default function Dashboard() {
  return (
    <>
      <Navbar />
      <div className="container mt-4">
        <h2>Dashboard</h2>
        <p>Welcome to the Student Attendance System.</p>
      </div>
    </>
  );
}