import 'bootstrap/dist/css/bootstrap.min.css';
import { ReactNode } from 'react';

export const metadata = {
  title: 'Student Attendance App',
  description: 'Attendance System',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}