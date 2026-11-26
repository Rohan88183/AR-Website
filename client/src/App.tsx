import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { HomePage } from './pages/public/HomePage';
import {
  AboutPage,
  SolutionsPage,
  QrToolsPublicPage,
  MiniBuilderPublicPage,
  ResellerProgramPage,
  PricingPage,
  HowItWorksPage,
  ContactPage,
  FaqPage,
  LegalPage,
} from './pages/public/PublicPages';
import { LoginPage, RegisterResellerPage } from './pages/public/AuthPages';
import { ResellerSitePage } from './pages/runtime/ResellerSitePage';
import { ClientMiniSitePage } from './pages/runtime/ClientMiniSitePage';
import { QrModuleRuntimePage } from './pages/runtime/QrModuleRuntimePage';
import { ResellerDashboard } from './pages/reseller/ResellerDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ClientPortal } from './pages/client/ClientPortal';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: Array<'super_admin' | 'reseller_admin' | 'reseller_staff' | 'end_client'>;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#525866]">Verifying session...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/solutions" element={<SolutionsPage />} />
          <Route path="/qr-tools" element={<QrToolsPublicPage />} />
          <Route path="/mini-website-builder" element={<MiniBuilderPublicPage />} />
          <Route path="/reseller-program" element={<ResellerProgramPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterResellerPage />} />

          {/* Legal Pages */}
          <Route path="/legal/terms" element={<LegalPage kind="terms" />} />
          <Route path="/legal/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/legal/refund" element={<LegalPage kind="refund" />} />
          <Route path="/legal/billing" element={<LegalPage kind="billing" />} />

          {/* Multi-Tenant Live Sites & 25 QR Modules */}
          <Route path="/r/:resellerSlug" element={<ResellerSitePage />} />
          <Route path="/r/:resellerSlug/:siteSlug" element={<ClientMiniSitePage />} />
          <Route path="/m/:shortCode" element={<QrModuleRuntimePage />} />

          {/* Protected Portals */}
          <Route
            path="/reseller"
            element={
              <ProtectedRoute allowedRoles={['reseller_admin', 'reseller_staff']}>
                <ResellerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/client"
            element={
              <ProtectedRoute allowedRoles={['end_client']}>
                <ClientPortal />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
