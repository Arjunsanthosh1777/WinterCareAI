/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TouchFeedback } from './components/TouchFeedback';
import { AuthProvider } from './context/AuthContext';
import { AdminDashboard } from './pages/AdminDashboard';
import { AiMatchingPage } from './pages/AiMatchingPage';
import { AuthPage } from './pages/AuthPage';
import { AwsArchitecturePage } from './pages/AwsArchitecturePage';
import { BrowseDonationsPage } from './pages/BrowseDonationsPage';
import { DonatePage } from './pages/DonatePage';
import { DonorDashboard } from './pages/DonorDashboard';
import { LandingPage } from './pages/LandingPage';
import { ProfilePage } from './pages/ProfilePage';
import { ShelterDashboard } from './pages/ShelterDashboard';
import { SheltersMapPage } from './pages/SheltersMapPage';
import { TrackingPage } from './pages/TrackingPage';
import { VolunteerDashboard } from './pages/VolunteerDashboard';

export default function App() {
  return (
    <AuthProvider>
      <TouchFeedback />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage defaultTab="login" />} />
          <Route path="/register" element={<AuthPage defaultTab="register" />} />
          <Route path="/forgot-password" element={<AuthPage defaultTab="forgot" />} />

          <Route path="/donor" element={<DonorDashboard />} />
          <Route path="/donate" element={<DonatePage />} />
          <Route path="/browse" element={<BrowseDonationsPage />} />
          <Route path="/shelters-map" element={<SheltersMapPage />} />
          <Route path="/ai-matching" element={<AiMatchingPage />} />
          <Route path="/volunteer" element={<VolunteerDashboard />} />
          <Route path="/tracking" element={<TrackingPage />} />
          <Route path="/tracking/:trackingId" element={<TrackingPage />} />
          <Route path="/shelter" element={<ShelterDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/aws-architecture" element={<AwsArchitecturePage />} />
          <Route path="/profile" element={<ProfilePage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
