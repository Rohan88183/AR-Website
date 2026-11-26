import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from './api';

export interface AuthUser {
  id: string;
  email: string;
  role: 'super_admin' | 'reseller_admin' | 'reseller_staff' | 'end_client';
  resellerId?: string | null;
  clientId?: string | null;
  profile?: {
    full_name: string;
    mobile?: string;
    city?: string;
    state?: string;
  };
}

export interface TenantInfo {
  id: string;
  agency_name: string;
  slug: string;
  subdomain?: string;
  white_label_enabled: boolean;
  brand_primary_color: string;
  brand_accent_color: string;
  brand_font_family: string;
  logo_url?: string;
  login_banner_title?: string;
  login_banner_subtitle?: string;
  footer_text?: string;
  support_email?: string;
  support_phone?: string;
  support_whatsapp?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  reseller: Record<string, unknown> | null;
  client: Record<string, unknown> | null;
  tenant: TenantInfo | null;
  platform: { name: string; gstEnabled: boolean; gstRatePercent: number; announcement: string };
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  loadTenantBySlug: (slug: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [reseller, setReseller] = useState<Record<string, unknown> | null>(null);
  const [client, setClient] = useState<Record<string, unknown> | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [platform, setPlatform] = useState({
    name: 'AR Website Creators',
    gstEnabled: false,
    gstRatePercent: 0,
    announcement: '',
  });
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setReseller(null);
      setClient(null);
      return;
    }
    try {
      const data = await apiFetch<{ user: AuthUser; reseller: Record<string, unknown> | null; client: Record<string, unknown> | null }>('/api/auth/me');
      setUser(data.user);
      setReseller(data.reseller);
      setClient(data.client);
    } catch {
      setStoredToken(null);
      setUser(null);
      setReseller(null);
      setClient(null);
    }
  };

  const loadTenantBySlug = async (slug = '') => {
    try {
      const qs = slug ? `?slug=${encodeURIComponent(slug)}` : '';
      const data = await apiFetch<{ platform: typeof platform; tenant: TenantInfo | null }>(`/api/public/tenant${qs}`);
      setPlatform(data.platform);
      setTenant(data.tenant);
    } catch {
      // Ignore transient tenant lookup errors
    }
  };

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const agencyParam = params.get('agency') || '';
      await Promise.all([refreshMe(), loadTenantBySlug(agencyParam)]);
      setLoading(false);
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    await refreshMe();
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setReseller(null);
    setClient(null);
  };

  return (
    <AuthContext.Provider value={{ user, reseller, client, tenant, platform, loading, login, logout, refreshMe, loadTenantBySlug }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
