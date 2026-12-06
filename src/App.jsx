import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider } from './contexts/AuthContext';
import PublicLayout from './layouts/PublicLayout';

// Halaman Publik & Autentikasi
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Dashboard 4 Role
import AdminDashboard from './pages/admin/AdminDashboard';
import PetugasDashboard from './pages/petugas/PetugasDashboard';
import MasyarakatDashboard from './pages/masyarakat/MasyarakatDashboard';
import MitraDashboard from './pages/mitra/MitraDashboard';

// Modul Admin
import UsersManagementPage from './pages/admin/UsersManagementPage';
import RegistrationsMonitorPage from './pages/admin/RegistrationsMonitorPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';

// Modul Petugas
import PetugasRegistrationsPage from './pages/petugas/RegistrationsPage';
import ScanQRPage from './pages/petugas/ScanQRPage';
import AttendanceRecapPage from './pages/petugas/AttendanceRecapPage';

// Modul Masyarakat
import ProgramsPage from './pages/masyarakat/ProgramsPage';
import RegistrationsPage from './pages/masyarakat/RegistrationsPage';
import AttendanceHistoryPage from './pages/masyarakat/AttendanceHistoryPage';
import AiAssistantPage from './pages/masyarakat/AiAssistantPage';

// Modul Mitra
import AvailableProgramsPage from './pages/mitra/AvailableProgramsPage';
import SubmitReportPage from './pages/mitra/SubmitReportPage';
import MitraReportsPage from './pages/mitra/MitraReportsPage';

// Modul Bersama Lintas Role (Tetap Terproteksi per Role Prop)
import ProgramsManagementPage from './pages/shared/ProgramsManagementPage';
import ReservationsManagementPage from './pages/shared/ReservationsManagementPage';
import ReportsVerificationPage from './pages/shared/ReportsVerificationPage';
import UserReservationsPage from './pages/shared/UserReservationsPage';
import AiInsightPage from './pages/shared/AiInsightPage';
import ProfileSettingsPage from './pages/shared/ProfileSettingsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* HALAMAN PUBLIK & AUTENTIKASI */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* PORTAL ADMIN */}
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<UsersManagementPage />} />
          <Route
            path="/admin/programs"
            element={<ProgramsManagementPage role="admin" />}
          />
          <Route
            path="/admin/registrations"
            element={<RegistrationsMonitorPage />}
          />
          <Route
            path="/admin/reservations"
            element={<ReservationsManagementPage role="admin" />}
          />
          <Route
            path="/admin/reports"
            element={<ReportsVerificationPage role="admin" />}
          />
          <Route path="/admin/logs" element={<AuditLogsPage />} />
          <Route path="/admin/recap" element={<AiInsightPage role="admin" />} />
          <Route
            path="/admin/profile"
            element={<ProfileSettingsPage role="admin" />}
          />

          {/* PORTAL PETUGAS */}
          <Route path="/petugas/dashboard" element={<PetugasDashboard />} />
          <Route
            path="/petugas/programs"
            element={<ProgramsManagementPage role="petugas" />}
          />
          <Route
            path="/petugas/registrations"
            element={<PetugasRegistrationsPage />}
          />
          <Route path="/petugas/scan-qr" element={<ScanQRPage />} />
          <Route
            path="/petugas/attendance"
            element={<AttendanceRecapPage role="petugas" />}
          />
          <Route
            path="/petugas/reservations"
            element={<ReservationsManagementPage role="petugas" />}
          />
          <Route
            path="/petugas/reports"
            element={<ReportsVerificationPage role="petugas" />}
          />
          <Route
            path="/petugas/ai-insight"
            element={<AiInsightPage role="petugas" />}
          />
          <Route
            path="/petugas/profile"
            element={<ProfileSettingsPage role="petugas" />}
          />

          {/* PORTAL MASYARAKAT */}
          <Route
            path="/masyarakat/dashboard"
            element={<MasyarakatDashboard />}
          />
          <Route path="/masyarakat/programs" element={<ProgramsPage />} />
          <Route
            path="/masyarakat/registrations"
            element={<RegistrationsPage />}
          />
          <Route
            path="/masyarakat/attendance"
            element={<AttendanceHistoryPage />}
          />
          <Route
            path="/masyarakat/reservations"
            element={<UserReservationsPage role="masyarakat" />}
          />
          <Route
            path="/masyarakat/ai-assistant"
            element={<AiAssistantPage />}
          />
          <Route
            path="/masyarakat/profile"
            element={<ProfileSettingsPage role="masyarakat" />}
          />

          {/* PORTAL MITRA */}
          <Route path="/mitra/dashboard" element={<MitraDashboard />} />
          <Route path="/mitra/programs" element={<AvailableProgramsPage />} />
          <Route
            path="/mitra/reservations"
            element={<UserReservationsPage role="mitra" />}
          />
          <Route path="/mitra/reports/new" element={<SubmitReportPage />} />
          <Route path="/mitra/reports" element={<MitraReportsPage />} />
          <Route
            path="/mitra/profile"
            element={<ProfileSettingsPage role="mitra" />}
          />

          {/* HALAMAN TIDAK DITEMUKAN */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
