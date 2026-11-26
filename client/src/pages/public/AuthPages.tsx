import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Layers, ShieldAlert, CheckCircle2, Upload, ArrowRight } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { apiFetch, formatInr, setStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu',
  'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

function isValidGstinFormat(val: string) {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(val.trim().toUpperCase());
}

export function LoginPage() {
  const { login, tenant, loadTenantBySlug } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const agencySlug = searchParams.get('agency') || '';

  useEffect(() => {
    if (agencySlug) {
      loadTenantBySlug(agencySlug);
    }
  }, [agencySlug]);

  const isWhiteLabel = Boolean(tenant && tenant.white_label_enabled);
  const primaryColor = isWhiteLabel ? tenant!.brand_primary_color : '#0F4C3A';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const loggedUser = await login(email, password);
      if (loggedUser.role === 'super_admin') navigate('/admin');
      else if (loggedUser.role === 'end_client') navigate('/client');
      else navigate('/reseller');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (e: string, p: string) => {
    setEmail(e);
    setPassword(p);
  };

  const content = (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-7 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            {isWhiteLabel && tenant?.logo_url ? (
              <img src={tenant.logo_url} alt={tenant.agency_name} className="w-10 h-10 rounded-lg object-cover border border-[#E5E1D8]" />
            ) : (
              <span style={{ backgroundColor: primaryColor }} className="w-10 h-10 rounded-lg text-white flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </span>
            )}
            <div>
              <h1 className="font-bold text-lg text-[#111315]">
                {isWhiteLabel ? tenant!.login_banner_title || tenant!.agency_name : 'Sign in to AR Website Creators'}
              </h1>
              <p className="text-xs text-[#525866]">
                {isWhiteLabel ? tenant!.login_banner_subtitle || 'Partner & Client Access Portal' : 'Super Admin, Reseller Agency & Client Portal'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@agency.com"
                className="w-full rounded-xl border border-[#D7D1C5] px-3.5 py-2.5 text-sm bg-[#FAF9F6] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#D7D1C5] px-3.5 py-2.5 text-sm bg-[#FAF9F6] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>

            {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className="w-full rounded-xl py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 transition-opacity"
            >
              {submitting ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          {!isWhiteLabel && (
            <div className="mt-6 pt-5 border-t border-[#E5E1D8]">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#525866] mb-2.5">Seeded Demo Accounts</p>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => quickFill('admin@arwebsitecreators.com', 'Admin@AR2026!')}
                  className="text-left rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2 text-xs hover:bg-[#F2EFE9]"
                >
                  <span className="font-semibold text-[#111315]">Super Admin</span>
                  <span className="block font-mono text-[11px] text-[#525866]">admin@arwebsitecreators.com / Admin@AR2026!</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('partner@apexdigital.in', 'Partner@2026!')}
                  className="text-left rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2 text-xs hover:bg-[#F2EFE9]"
                >
                  <span className="font-semibold text-[#0F4C3A]">Reseller Partner (Apex Digital Studio)</span>
                  <span className="block font-mono text-[11px] text-[#525866]">partner@apexdigital.in / Partner@2026!</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickFill('client@copperkettle.in', 'Client@2026!')}
                  className="text-left rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2 text-xs hover:bg-[#F2EFE9]"
                >
                  <span className="font-semibold text-[#B45309]">End Client (The Copper Kettle)</span>
                  <span className="block font-mono text-[11px] text-[#525866]">client@copperkettle.in / Client@2026!</span>
                </button>
              </div>
              <p className="mt-4 text-xs text-center text-[#525866]">
                Want to launch an agency?{' '}
                <Link to="/register" className="font-semibold text-[#0F4C3A] hover:underline">
                  Register as a Reseller
                </Link>
              </p>
            </div>
          )}

          {isWhiteLabel && tenant?.support_email && (
            <p className="mt-5 pt-4 border-t border-[#E5E1D8] text-xs text-center text-[#525866]">
              Support: {tenant.support_email} {tenant.support_phone ? `• ${tenant.support_phone}` : ''}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  if (isWhiteLabel) {
    return <div className="min-h-screen bg-[#FAF9F6]">{content}</div>;
  }
  return <PublicLayout>{content}</PublicLayout>;
}

export function RegisterResellerPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshMe } = useAuth();

  const [packages, setPackages] = useState<Array<{ id: string; code: string; name: string; price_inr: number }>>([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    address: '',
    city: '',
    state: 'Maharashtra',
    pinCode: '',
    agencyName: '',
    businessType: 'Proprietorship',
    websiteUrl: '',
    businessEmail: '',
    businessPhone: '',
    gstRegistered: false,
    gstin: '',
    panNumber: '',
    udyamRegistered: false,
    udyamNumber: '',
    otherRegistrationDetails: '',
    packageCode: searchParams.get('package') || 'starter_partner',
    acceptTerms: false,
  });

  const [panFile, setPanFile] = useState<File | null>(null);
  const [gstFile, setGstFile] = useState<File | null>(null);
  const [otherFile, setOtherFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ packages: Array<{ id: string; code: string; name: string; price_inr: number }> }>('/api/public/packages').then((d) =>
      setPackages(d.packages),
    );
  }, []);

  const gstinEntered = form.gstin.trim().toUpperCase();
  const gstinValid = gstinEntered ? isValidGstinFormat(gstinEntered) : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.acceptTerms) {
      setError('Please accept the Terms & Conditions, Privacy Policy, and Billing Policy.');
      return;
    }
    if (form.gstRegistered && gstinEntered && !gstinValid) {
      setError('Entered GSTIN format is invalid (expected 15-character structure).');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        fd.append(k, String(v));
      });
      if (panFile) fd.append('panDocument', panFile);
      if (gstFile) fd.append('gstCertificate', gstFile);
      if (otherFile) fd.append('otherDocument', otherFile);

      const res = await apiFetch<{ token: string }>('/api/auth/register-reseller', {
        method: 'POST',
        body: fd,
      });
      setStoredToken(res.token);
      await refreshMe();
      navigate('/reseller');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="py-12 lg:py-16 bg-[#FAF9F6]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">Partner Onboarding</p>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#111315]">Reseller Partner Registration</h1>
            <p className="mt-2 text-sm text-[#525866]">
              GSTIN and Udyam registration are optional. All submitted business details and documents undergo admin verification and remain strictly confidential.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Personal Info */}
            <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 sm:p-8 space-y-4">
              <h2 className="font-semibold text-base text-[#111315] border-b border-[#EFECE4] pb-3">1. Personal Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name *</label>
                  <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Login Email Address *</label>
                  <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Mobile Number *</label>
                  <input required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Password (min 8 chars) *</label>
                  <input required minLength={8} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Street Address *</label>
                <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">City *</label>
                  <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">State *</label>
                  <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm bg-white">
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">PIN Code *</label>
                  <input required value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
              </div>
            </div>

            {/* Business Info */}
            <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 sm:p-8 space-y-4">
              <h2 className="font-semibold text-base text-[#111315] border-b border-[#EFECE4] pb-3">2. Business &amp; Agency Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Business / Agency Name *</label>
                  <input required value={form.agencyName} onChange={(e) => setForm({ ...form, agencyName: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Business Type *</label>
                  <select value={form.businessType} onChange={(e) => setForm({ ...form, businessType: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm bg-white">
                    {['Proprietorship', 'Individual', 'Partnership', 'LLP', 'Private Limited', 'Other'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Business Email *</label>
                  <input required type="email" value={form.businessEmail} onChange={(e) => setForm({ ...form, businessEmail: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Business Phone *</label>
                  <input required value={form.businessPhone} onChange={(e) => setForm({ ...form, businessPhone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Existing Website (optional)</label>
                  <input placeholder="https://youragency.com" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Intended Partner Package</label>
                  <select value={form.packageCode} onChange={(e) => setForm({ ...form, packageCode: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm bg-white">
                    {packages.map((p) => (
                      <option key={p.code} value={p.code}>{p.name} ({formatInr(p.price_inr)})</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Tax & Registration */}
            <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 sm:p-8 space-y-4">
              <h2 className="font-semibold text-base text-[#111315] border-b border-[#EFECE4] pb-3">3. Tax &amp; Registration Information (Optional where applicable)</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">GST Registered?</label>
                  <div className="flex gap-4 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input type="radio" checked={!form.gstRegistered} onChange={() => setForm({ ...form, gstRegistered: false, gstin: '' })} />
                      No
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input type="radio" checked={form.gstRegistered} onChange={() => setForm({ ...form, gstRegistered: true })} />
                      Yes
                    </label>
                  </div>
                </div>

                {form.gstRegistered && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">GSTIN (Optional)</label>
                    <input
                      value={form.gstin}
                      onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                      placeholder="27AABCU9603R1ZM"
                      className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm font-mono uppercase"
                    />
                    {gstinEntered && (
                      <p className={`mt-1 text-[11px] flex items-center gap-1 ${gstinValid ? 'text-emerald-700' : 'text-red-600'}`}>
                        {gstinValid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                        {gstinValid
                          ? 'GSTIN format matches standard 15-char pattern (format check does not confirm government registration).'
                          : 'Invalid GSTIN format (expected 15-character pattern).'}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1">PAN (where required / optional)</label>
                  <input
                    value={form.panNumber}
                    onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                    placeholder="ABCDE1234F"
                    className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Udyam Registration?</label>
                  <div className="flex gap-4 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input type="radio" checked={!form.udyamRegistered} onChange={() => setForm({ ...form, udyamRegistered: false, udyamNumber: '' })} />
                      No
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input type="radio" checked={form.udyamRegistered} onChange={() => setForm({ ...form, udyamRegistered: true })} />
                      Yes
                    </label>
                  </div>
                </div>

                {form.udyamRegistered && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Udyam Registration Number (optional)</label>
                    <input
                      value={form.udyamNumber}
                      onChange={(e) => setForm({ ...form, udyamNumber: e.target.value.toUpperCase() })}
                      placeholder="UDYAM-MH-00-0000000"
                      className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm font-mono uppercase"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1">Other Registration Details (optional)</label>
                  <input
                    value={form.otherRegistrationDetails}
                    onChange={(e) => setForm({ ...form, otherRegistrationDetails: e.target.value })}
                    placeholder="Shop & Establishment / Gumasta / MSME note"
                    className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Verification Documents */}
            <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 sm:p-8 space-y-4">
              <h2 className="font-semibold text-base text-[#111315] border-b border-[#EFECE4] pb-3">4. Verification Documents (Private &amp; Admin-Only)</h2>
              <p className="text-xs text-[#525866]">
                Uploaded files are stored privately and never displayed publicly. Submit only applicable documents (PNG, JPEG, WEBP, or PDF up to 5 MB).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'PAN Document (if applicable)', file: panFile, setter: setPanFile },
                  { label: 'GST Certificate (if registered)', file: gstFile, setter: setGstFile },
                  { label: 'Other Verification Doc (optional)', file: otherFile, setter: setOtherFile },
                ].map((doc) => (
                  <label key={doc.label} className="rounded-xl border border-dashed border-[#C5BFB2] bg-[#FAF9F6] p-4 flex flex-col items-center text-center cursor-pointer hover:border-[#0F4C3A]">
                    <Upload className="w-4 h-4 text-[#0F4C3A] mb-1.5" />
                    <span className="text-xs font-medium text-[#111315]">{doc.label}</span>
                    <span className="text-[11px] text-[#525866] mt-1 truncate max-w-full">{doc.file ? doc.file.name : 'Choose file'}</span>
                    <input type="file" accept=".png,.jpg,.jpeg,.webp,.pdf" className="hidden" onChange={(e) => doc.setter(e.target.files?.[0] || null)} />
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4">
              <label className="flex items-start gap-2.5 text-xs text-[#525866]">
                <input type="checkbox" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} className="mt-0.5" />
                <span>
                  I confirm the submitted information is accurate and agree to the{' '}
                  <Link to="/legal/terms" className="underline text-[#0F4C3A]">Terms &amp; Conditions</Link>,{' '}
                  <Link to="/legal/privacy" className="underline text-[#0F4C3A]">Privacy Policy</Link>, and{' '}
                  <Link to="/legal/billing" className="underline text-[#0F4C3A]">Billing &amp; Payment Policy</Link>. I understand package activation occurs only after server-side payment verification and admin review.
                </span>
              </label>

              {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0B3B2D] disabled:opacity-60"
              >
                {submitting ? 'Submitting Application...' : 'Submit Reseller Application'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}
