import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { getSite } from './api';
import { StaffLayout } from './components/StaffLayout';
import { ToastProvider } from './components/ToastContext';
import { I18nProvider } from './i18n/I18nContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminInvitationsPage } from './pages/AdminInvitationsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminVisitsPage } from './pages/AdminVisitsPage';
import { CheckinPage } from './pages/CheckinPage';
import { InvitationPage } from './pages/InvitationPage';
import { ScanPage } from './pages/ScanPage';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { TodayPage } from './pages/TodayPage';
import { WalkinPage } from './pages/WalkinPage';
import { setFavicon } from './utils/favicon';

export default function App() {
  useEffect(() => {
    void getSite()
      .then((site) => setFavicon(site.logoUrl))
      .catch(() => setFavicon(null));
  }, []);

  return (
    <I18nProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Visitor pages */}
            <Route path="/" element={<CheckinPage />} />
            <Route path="/i/:code" element={<InvitationPage />} />

            {/* Staff login */}
            <Route path="/staff/login" element={<StaffLoginPage />} />

            {/* Operator & shared staff pages */}
            {/* One layout for all staff pages, so the sidebar and header stay mounted between pages.
                Admin-only pages are guarded inside StaffLayout. */}
            <Route element={<StaffLayout />}>
              <Route path="/staff/scan" element={<ScanPage />} />
              <Route path="/staff/walk-in" element={<WalkinPage />} />
              <Route path="/staff/today" element={<TodayPage />} />
              <Route path="/admin/invitations" element={<AdminInvitationsPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/visits" element={<AdminVisitsPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </I18nProvider>
  );
}
