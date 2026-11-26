import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Phone,
  MessageCircle,
  Mail,
  Download,
  MapPin,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Ticket,
  Star,
  Calendar,
  FileText,
  Tag,
  Search,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface ModuleRuntimeData {
  qr: {
    id: string;
    shortCode: string;
    title: string;
    moduleType: string;
    targetUrl?: string;
    scanCount: number;
    config: Record<string, unknown>;
  };
  brand: {
    agencyName: string;
    resellerSlug: string;
    primaryColor: string;
    accentColor: string;
    logoUrl?: string;
    footerText?: string;
    whiteLabelEnabled: boolean;
    clientBusinessName?: string;
  };
  pollResults: Record<string, number> | null;
  queueStats: { totalIssued: number; waiting: number; nowServing: number } | null;
  couponRedemptions: number;
}

export function QrModuleRuntimePage() {
  const { shortCode } = useParams();
  const [data, setData] = useState<ModuleRuntimeData | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState<Record<string, string>>({});
  const [submission, setSubmission] = useState<{ referenceCode: string; status: string; payload?: Record<string, unknown> } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lookupRef, setLookupRef] = useState('');
  const [lookupResult, setLookupResult] = useState<{ reference_code: string; status: string; updated_at: string } | null>(null);
  const [lookupError, setLookupError] = useState('');

  const load = () => {
    if (!shortCode) return;
    apiFetch<ModuleRuntimeData>(`/api/modules/${shortCode}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Module unavailable'));
  };

  useEffect(() => {
    load();
  }, [shortCode]);

  const submitForm = async (e: React.FormEvent, extra: Record<string, unknown> = {}) => {
    e.preventDefault();
    if (!shortCode) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ referenceCode: string; status: string; payload: Record<string, unknown> }>(
        `/api/modules/${shortCode}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ ...form, ...extra }),
        },
      );
      setSubmission(res);
      setForm({});
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const checkStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shortCode || !lookupRef.trim()) return;
    setLookupError('');
    setLookupResult(null);
    try {
      const res = await apiFetch<{ reference_code: string; status: string; updated_at: string }>(
        `/api/modules/${shortCode}/status/${encodeURIComponent(lookupRef.trim())}`,
      );
      setLookupResult(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Reference not found');
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E5E1D8] bg-white p-8 text-center">
          <h1 className="font-bold text-lg">QR Module Unavailable</h1>
          <p className="text-sm text-[#525866] mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#525866]">Loading module...</div>;
  }

  const { qr, brand } = data;
  const c = qr.config;
  const primary = brand.primaryColor || '#0F4C3A';
  const mType = qr.moduleType;

  const renderModuleBody = () => {
    // 1 & 2. Digital Visiting Card (+ Contact Collection)
    if (mType === 'digital_visiting_card' || mType === 'digital_visiting_card_contact') {
      const wa = String(c.whatsapp || '').replace(/[^0-9]/g, '');
      return (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#525866]">Digital Visiting Card</p>
            <h1 className="text-2xl font-bold mt-1">{String(c.fullName || qr.title)}</h1>
            <p className="text-sm font-medium text-[#0F4C3A]">{String(c.designation || '')}</p>
            <p className="text-xs text-[#525866]">{String(c.company || '')}</p>
            {Boolean(c.bio) && <p className="mt-3 text-sm text-[#525866] leading-relaxed">{String(c.bio)}</p>}

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {Boolean(c.phone) && (
                <a href={`tel:${String(c.phone)}`} style={{ backgroundColor: primary }} className="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-white">
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
              )}
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D7D1C5] py-2.5 text-xs font-semibold">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
              {Boolean(c.email) && (
                <a href={`mailto:${String(c.email)}`} className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D7D1C5] py-2.5 text-xs font-semibold">
                  <Mail className="w-3.5 h-3.5" /> Email
                </a>
              )}
              <a href={`/api/modules/${qr.shortCode}/vcard`} className="flex items-center justify-center gap-1.5 rounded-xl border border-[#0F4C3A] text-[#0F4C3A] py-2.5 text-xs font-semibold">
                <Download className="w-3.5 h-3.5" /> Save vCard
              </a>
            </div>
            {Boolean(c.address) && <p className="mt-4 text-xs text-[#525866] flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {String(c.address)}</p>}
          </div>

          {mType === 'digital_visiting_card_contact' && (
            <form onSubmit={submitForm} className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-3">
              <h2 className="font-semibold text-sm">Share Your Contact Back</h2>
              <p className="text-xs text-[#525866]">{String(c.collectPrompt || 'Leave your details so we can save your contact.')}</p>
              {submission ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">Contact shared! Reference: {submission.referenceCode}</div>
              ) : (
                <>
                  <input required placeholder="Your Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                  <input required placeholder="Phone / WhatsApp" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                  <input type="email" placeholder="Email (optional)" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                  <button disabled={submitting} style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-xs font-semibold text-white">
                    {submitting ? 'Sharing...' : 'Send My Contact'}
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      );
    }

    // 3. Restaurant Digital Menu
    if (mType === 'restaurant_digital_menu') {
      const categories = Array.isArray(c.categories)
        ? (c.categories as Array<{ name: string; items: Array<{ name: string; price: number; dietary?: string; description?: string }> }>)
        : [];
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <h1 className="font-serif text-3xl">{String(c.restaurantName || qr.title)}</h1>
            <p className="text-xs text-[#525866] mt-1">{String(c.tagline || '')}</p>
            {Boolean(c.wifiNote) && <p className="mt-2 inline-block rounded bg-[#FAF9F6] border border-[#E5E1D8] px-2.5 py-1 text-[11px] font-mono">{String(c.wifiNote)}</p>}
          </div>
          {categories.map((cat, idx) => (
            <div key={idx} className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
              <h2 className="font-bold text-sm uppercase tracking-wider text-[#0F4C3A] mb-3">{cat.name}</h2>
              <div className="divide-y divide-[#EFECE4]">
                {cat.items.map((it, ii) => (
                  <div key={ii} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${it.dietary === 'Non-Veg' ? 'bg-red-600' : 'bg-emerald-600'}`} />
                        <span className="font-semibold text-sm">{it.name}</span>
                      </div>
                      {it.description && <p className="text-xs text-[#525866] mt-0.5">{it.description}</p>}
                    </div>
                    <span className="font-bold text-sm tabular-nums shrink-0">{String(c.currency || '₹')}{it.price}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 4 & 5. Visitor Registration & Visitor Management with Approval
    if (mType === 'visitor_registration' || mType === 'visitor_management_approval') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <p className="font-mono text-[11px] uppercase text-[#0F4C3A]">
              {mType === 'visitor_management_approval' ? 'Gate Approval Check-In' : 'Digital Visitor Log'}
            </p>
            <h1 className="text-xl font-bold mt-1">{String(c.facilityName || qr.title)}</h1>
            <p className="text-xs text-[#525866] mt-1">{String(c.welcomeMessage || c.instructions || '')}</p>

            {submission ? (
              <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-950">
                <p className="font-bold">Pass Code: <span className="font-mono">{submission.referenceCode}</span></p>
                <p className="text-xs mt-1">Current Status: <strong className="uppercase">{submission.status.replace('_', ' ')}</strong></p>
              </div>
            ) : (
              <form onSubmit={submitForm} className="mt-4 space-y-3">
                <input required placeholder="Visitor Full Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <input required placeholder="Mobile Number" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <input required placeholder="Person / Dept to Meet" value={form.host || ''} onChange={(e) => setForm({ ...form, host: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <input required placeholder="Purpose of Visit" value={form.purpose || ''} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <button disabled={submitting} style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-sm font-semibold text-white">
                  {submitting ? 'Checking In...' : 'Submit Check-In'}
                </button>
              </form>
            )}
          </div>

          <form onSubmit={checkStatus} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-2">
            <p className="text-xs font-semibold">Check Pass Approval Status</p>
            <div className="flex gap-2">
              <input placeholder="Pass Code (e.g. VIS-...)" value={lookupRef} onChange={(e) => setLookupRef(e.target.value)} className="flex-1 rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs font-mono uppercase" />
              <button className="rounded-lg bg-[#111315] px-3 py-2 text-xs font-semibold text-white">Check</button>
            </div>
            {lookupResult && <p className="text-xs text-emerald-700 font-semibold">Status: {lookupResult.status.toUpperCase()}</p>}
            {lookupError && <p className="text-xs text-red-600">{lookupError}</p>}
          </form>
        </div>
      );
    }

    // 6. Queue and Token Management
    if (mType === 'queue_token_management') {
      const qs = data.queueStats || { totalIssued: 0, waiting: 0, nowServing: 0 };
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 text-center">
            <p className="font-mono text-[11px] uppercase text-[#0F4C3A]">Live Queue Counter</p>
            <h1 className="text-xl font-bold mt-1">{String(c.counterName || qr.title)}</h1>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#0E1113] text-white p-4">
                <p className="text-[10px] font-mono uppercase text-[#9CA3AF]">Now Serving</p>
                <p className="text-2xl font-bold font-mono text-[#6EE7B7] mt-1">
                  {String(c.prefix || 'TKN')}-{String(qs.nowServing).padStart(3, '0')}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] p-4">
                <p className="text-[10px] font-mono uppercase text-[#525866]">Waiting Ahead</p>
                <p className="text-2xl font-bold tabular-nums mt-1">{qs.waiting}</p>
              </div>
            </div>

            {submission ? (
              <div className="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-950">
                <Ticket className="w-6 h-6 text-emerald-700 mx-auto mb-1" />
                <p className="text-xs">Your Token Number</p>
                <p className="text-2xl font-bold font-mono mt-0.5">{submission.referenceCode}</p>
              </div>
            ) : (
              <form onSubmit={submitForm} className="mt-5 space-y-3 text-left">
                <input required placeholder="Your Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <input required placeholder="Mobile Number" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <button disabled={submitting} style={{ backgroundColor: primary }} className="w-full rounded-xl py-3 text-sm font-semibold text-white">
                  {submitting ? 'Generating Token...' : 'Issue Queue Token'}
                </button>
              </form>
            )}
          </div>
        </div>
      );
    }

    // 7. Renewal Reminder
    if (mType === 'renewal_reminder') {
      const items = Array.isArray(c.items) ? (c.items as Array<{ label: string; dueDate: string; amount: string; status: string }>) : [];
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4">
          <h1 className="text-xl font-bold">{String(c.businessName || qr.title)}</h1>
          <div className="space-y-2.5">
            {items.map((it, i) => (
              <div key={i} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-sm">{it.label}</p>
                  <p className="text-[#525866] mt-0.5">Due: {it.dueDate}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{it.amount}</p>
                  <span className="inline-block rounded bg-amber-100 text-amber-900 px-2 py-0.5 text-[10px] font-semibold mt-1">{it.status}</span>
                </div>
              </div>
            ))}
          </div>
          {submission ? (
            <p className="text-xs text-emerald-700 font-semibold">Renewal callback logged ({submission.referenceCode}).</p>
          ) : (
            <form onSubmit={submitForm} className="space-y-2.5 pt-2 border-t border-[#EFECE4]">
              <p className="text-xs font-semibold">Request Renewal Callback</p>
              <input required placeholder="Customer Name / Contract ID" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <input required placeholder="Phone Number" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <button style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-xs font-semibold text-white">Request Renewal</button>
            </form>
          )}
        </div>
      );
    }

    // 8. Mini Business Website bridge
    if (mType === 'mini_business_website') {
      const target = qr.targetUrl || `/r/${brand.resellerSlug}/${String(c.websiteSlug || '')}`;
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 text-center space-y-4">
          <h1 className="text-xl font-bold">{qr.title}</h1>
          <p className="text-sm text-[#525866]">{String(c.description || 'Proceed to the business mini website.')}</p>
          <Link to={target} style={{ backgroundColor: primary }} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white">
            Open Mini Website <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      );
    }

    // 9. Customer Complaint Register
    if (mType === 'customer_complaint_register') {
      const cats = Array.isArray(c.categories) ? (c.categories as string[]) : ['Service Quality', 'Billing', 'Other'];
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <h1 className="text-xl font-bold">{String(c.organizationName || qr.title)}</h1>
            <p className="text-xs text-[#525866] mt-1">{String(c.slaText || '')}</p>
            {submission ? (
              <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-950">
                Ticket Registered: <strong className="font-mono">{submission.referenceCode}</strong> (Status: {submission.status})
              </div>
            ) : (
              <form onSubmit={submitForm} className="mt-4 space-y-3">
                <input required placeholder="Your Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <input required placeholder="Phone or Email" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <select value={form.category || cats[0]} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm bg-white">
                  {cats.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
                </select>
                <textarea required rows={3} placeholder="Describe the issue" value={form.details || ''} onChange={(e) => setForm({ ...form, details: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
                <button style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-sm font-semibold text-white">Register Complaint</button>
              </form>
            )}
          </div>
          <form onSubmit={checkStatus} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-2">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Search className="w-3.5 h-3.5" /> Track Existing Ticket</p>
            <div className="flex gap-2">
              <input placeholder="CMP-XXXXX" value={lookupRef} onChange={(e) => setLookupRef(e.target.value)} className="flex-1 rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs font-mono uppercase" />
              <button className="rounded-lg bg-[#111315] px-3 py-2 text-xs font-semibold text-white">Lookup</button>
            </div>
            {lookupResult && <p className="text-xs text-emerald-700 font-semibold">Current Status: {lookupResult.status.toUpperCase()}</p>}
            {lookupError && <p className="text-xs text-red-600">{lookupError}</p>}
          </form>
        </div>
      );
    }

    // 10. Google Review Link
    if (mType === 'google_review_link') {
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 text-center space-y-4">
          <Star className="w-8 h-8 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold">{String(c.businessName || qr.title)}</h1>
          <p className="text-sm text-[#525866]">{String(c.promptHeadline || 'Share your experience on Google')}</p>
          <a href={String(c.googleReviewUrl || '#')} target="_blank" rel="noreferrer" style={{ backgroundColor: primary }} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white">
            Leave a Google Review <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      );
    }

    // 11 & 23. Document Info Page & Product Instructions Page
    if (mType === 'document_information_page' || mType === 'product_instructions_page') {
      const steps = Array.isArray(c.steps) ? (c.steps as string[]) : Array.isArray(c.highlights) ? (c.highlights as string[]) : [];
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4">
          <FileText className="w-6 h-6 text-[#0F4C3A]" />
          <h1 className="text-xl font-bold">{String(c.documentTitle || c.productName || qr.title)}</h1>
          <p className="text-xs font-mono text-[#525866]">{String(c.issuer || c.modelNo || '')} {c.version ? `• v${c.version}` : ''}</p>
          {Boolean(c.summary) && <p className="text-sm text-[#525866] leading-relaxed">{String(c.summary)}</p>}
          {steps.length > 0 && (
            <ol className="space-y-2 text-sm list-decimal pl-5">
              {steps.map((st, i) => <li key={i}>{st}</li>)}
            </ol>
          )}
          {Boolean(c.safetyNote) && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">{String(c.safetyNote)}</div>
          )}
          {Boolean(c.documentUrl) && (
            <a href={String(c.documentUrl)} target="_blank" rel="noreferrer" style={{ backgroundColor: primary }} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white">
              Open Full Document <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      );
    }

    // 12. Lead Generation Form
    if (mType === 'lead_generation_form') {
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-3">
          <h1 className="text-xl font-bold">{String(c.headline || qr.title)}</h1>
          <p className="text-xs text-[#525866]">{String(c.subheadline || '')}</p>
          {submission ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-950">Inquiry submitted ({submission.referenceCode}).</div>
          ) : (
            <form onSubmit={submitForm} className="space-y-3">
              <input required placeholder="Full Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <input required placeholder="Phone Number" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <input type="email" placeholder="Email Address" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <textarea rows={3} placeholder="Requirements" value={form.message || ''} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <button style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-sm font-semibold text-white">{String(c.ctaLabel || 'Submit')}</button>
            </form>
          )}
        </div>
      );
    }

    // 13. Appointment Booking
    if (mType === 'appointment_booking') {
      const services = Array.isArray(c.services) ? (c.services as string[]) : ['Consultation'];
      const slots = Array.isArray(c.slots) ? (c.slots as string[]) : ['10:00 AM', '02:00 PM'];
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-3">
          <Calendar className="w-6 h-6 text-[#0F4C3A]" />
          <h1 className="text-xl font-bold">{String(c.businessName || qr.title)}</h1>
          {submission ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-950">
              Booking Request Logged: <strong className="font-mono">{submission.referenceCode}</strong>
            </div>
          ) : (
            <form onSubmit={submitForm} className="space-y-3">
              <select value={form.service || services[0]} onChange={(e) => setForm({ ...form, service: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm bg-white">
                {services.map((s) => <option key={s}>{s}</option>)}
              </select>
              <input required type="date" value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <select value={form.slot || slots[0]} onChange={(e) => setForm({ ...form, slot: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm bg-white">
                {slots.map((s) => <option key={s}>{s}</option>)}
              </select>
              <input required placeholder="Your Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <input required placeholder="Phone / WhatsApp" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <button style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-sm font-semibold text-white">Confirm Slot Request</button>
            </form>
          )}
        </div>
      );
    }

    // 14. Poll and Voting
    if (mType === 'poll_and_voting') {
      const options = Array.isArray(c.options) ? (c.options as string[]) : [];
      const results = data.pollResults || {};
      const totalVotes = Object.values(results).reduce((a, b) => a + b, 0);
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4">
          <p className="font-mono text-[11px] uppercase text-[#0F4C3A]">Live Poll • {totalVotes} Votes</p>
          <h1 className="text-lg font-bold">{String(c.question || qr.title)}</h1>
          <div className="space-y-2.5">
            {options.map((opt) => {
              const count = results[opt] || 0;
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(submission) || submitting}
                  onClick={(e) => submitForm(e as unknown as React.FormEvent, { option: opt })}
                  className="w-full text-left rounded-xl border border-[#E5E1D8] p-3 hover:border-[#0F4C3A] transition-colors"
                >
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span>{opt}</span>
                    <span className="tabular-nums">{pct}% ({count})</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F2EFE9] overflow-hidden">
                    <div style={{ width: `${pct}%`, backgroundColor: primary }} className="h-full transition-all" />
                  </div>
                </button>
              );
            })}
          </div>
          {submission && <p className="text-xs text-emerald-700 font-semibold">Vote recorded! Ref: {submission.referenceCode}</p>}
        </div>
      );
    }

    // 15. Event Registration
    if (mType === 'event_registration') {
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-3">
          <p className="font-mono text-[11px] uppercase text-[#0F4C3A]">{String(c.eventDate || '')}</p>
          <h1 className="text-xl font-bold">{String(c.eventName || qr.title)}</h1>
          <p className="text-xs text-[#525866]">{String(c.venue || '')} • {String(c.description || '')}</p>
          {submission ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-950">
              Registration Confirmed! Entry Pass: <strong className="font-mono">{submission.referenceCode}</strong>
            </div>
          ) : (
            <form onSubmit={submitForm} className="space-y-3 pt-2">
              <input required placeholder="Attendee Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <input required type="email" placeholder="Email Address" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <input required placeholder="Mobile Number" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <button style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-sm font-semibold text-white">Register &amp; Get Pass</button>
            </form>
          )}
        </div>
      );
    }

    // 16. Google Maps Location Page
    if (mType === 'google_maps_location') {
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-3">
          <MapPin className="w-6 h-6 text-[#0F4C3A]" />
          <h1 className="text-xl font-bold">{String(c.placeName || qr.title)}</h1>
          <p className="text-sm text-[#525866]">{String(c.address || '')}</p>
          {Boolean(c.landmark) && <p className="text-xs text-[#525866]">Landmark: {String(c.landmark)}</p>}
          {Boolean(c.hours) && <p className="text-xs font-mono text-[#0F4C3A]">Hours: {String(c.hours)}</p>}
          <a href={String(c.mapsUrl || '#')} target="_blank" rel="noreferrer" style={{ backgroundColor: primary }} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white">
            Open Directions in Google Maps <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      );
    }

    // 17. Product Catalogue
    if (mType === 'product_catalogue') {
      const products = Array.isArray(c.products) ? (c.products as Array<{ sku: string; name: string; price: number; unit: string; spec: string }>) : [];
      const wa = String(c.whatsapp || '').replace(/[^0-9]/g, '');
      return (
        <div className="space-y-3">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <h1 className="text-xl font-bold">{String(c.storeName || qr.title)}</h1>
          </div>
          {products.map((p) => (
            <div key={p.sku} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] text-[#525866]">{p.sku}</p>
                <h2 className="font-semibold text-sm">{p.name}</h2>
                <p className="text-xs text-[#525866] mt-0.5">{p.spec}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold text-sm">{String(c.currency || '₹')}{p.price}</p>
                {wa && (
                  <a
                    href={`https://wa.me/${wa}?text=${encodeURIComponent(`Interested in ${p.name} (${p.sku})`)}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: primary }}
                    className="text-xs font-semibold underline mt-1 inline-block"
                  >
                    Inquire
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 18 & 19. Emergency Contact QR & Pet ID Page
    if (mType === 'emergency_contact_qr' || mType === 'pet_identification_page') {
      const isPet = mType === 'pet_identification_page';
      return (
        <div className="rounded-2xl border border-red-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-700 font-semibold text-xs uppercase font-mono">
            <AlertTriangle className="w-4 h-4" /> {isPet ? 'Pet Identification Tag' : 'Emergency ICE Tag'}
          </div>
          <h1 className="text-xl font-bold">{String(isPet ? c.petName : c.ownerAlias || qr.title)}</h1>
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] p-4 text-xs space-y-1.5">
            {isPet ? (
              <>
                <p><strong>Breed:</strong> {String(c.speciesBreed || '')}</p>
                <p><strong>Owner:</strong> {String(c.ownerName || '')}</p>
                <p><strong>Vaccination:</strong> {String(c.vaccinationNote || '')}</p>
                <p><strong>Area:</strong> {String(c.homeArea || '')}</p>
              </>
            ) : (
              <>
                <p><strong>Blood Group:</strong> {String(c.bloodGroup || '')}</p>
                <p><strong>Primary ICE:</strong> {String(c.primaryIceName || '')}</p>
                <p><strong>Medical Notes:</strong> {String(c.medicalNotes || '')}</p>
              </>
            )}
          </div>
          <a href={`tel:${String(isPet ? c.ownerPhone : c.primaryIcePhone || '')}`} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 py-3 text-sm font-semibold text-white">
            <Phone className="w-4 h-4" /> Call {isPet ? 'Owner' : 'Emergency Contact'}
          </a>
          {submission ? (
            <p className="text-xs text-emerald-700 font-semibold">Finder alert sent ({submission.referenceCode}).</p>
          ) : (
            <form onSubmit={submitForm} className="space-y-2 pt-2 border-t border-[#EFECE4]">
              <p className="text-xs font-semibold">Send Location / Finder Note</p>
              <input required placeholder="Your Phone" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs" />
              <input required placeholder="Current Location / Landmark" value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs" />
              <button className="w-full rounded-lg bg-[#111315] py-2 text-xs font-semibold text-white">Send Finder Alert</button>
            </form>
          )}
        </div>
      );
    }

    // 20. Digital Coupons
    if (mType === 'digital_coupons') {
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 text-center space-y-4">
          <Tag className="w-7 h-7 text-[#0F4C3A] mx-auto" />
          <h1 className="text-xl font-bold">{String(c.brandName || qr.title)}</h1>
          <div className="rounded-xl border-2 border-dashed border-[#0F4C3A] bg-[#FAF9F6] p-4">
            <p className="text-lg font-bold text-[#0F4C3A]">{String(c.discountText || '')}</p>
            <p className="font-mono text-base font-bold mt-1">{String(c.couponCode || '')}</p>
            <p className="text-[11px] text-[#525866] mt-1">Valid until {String(c.validUntil || '')} • Claimed {data.couponRedemptions} times</p>
          </div>
          <p className="text-xs text-[#525866]">{String(c.terms || '')}</p>
          {submission ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
              Voucher Claimed! Code: <strong className="font-mono">{submission.referenceCode}</strong>
            </div>
          ) : (
            <form onSubmit={submitForm} className="space-y-2 text-left">
              <input required placeholder="Your Phone to Claim" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm" />
              <button style={{ backgroundColor: primary }} className="w-full rounded-xl py-2.5 text-sm font-semibold text-white">Claim Digital Coupon</button>
            </form>
          )}
        </div>
      );
    }

    // 21. Service Provider Profile
    if (mType === 'service_provider_profile') {
      const rates = Array.isArray(c.rateCard) ? (c.rateCard as Array<{ service: string; price: string }>) : [];
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4">
          <h1 className="text-xl font-bold">{String(c.providerName || qr.title)}</h1>
          <p className="text-xs font-mono text-[#0F4C3A]">License: {String(c.licenseNo || 'Verified')} • Areas: {String(c.serviceAreas || '')}</p>
          <div className="divide-y divide-[#EFECE4] border-y border-[#EFECE4]">
            {rates.map((r, i) => (
              <div key={i} className="py-2.5 flex justify-between text-sm">
                <span>{r.service}</span>
                <span className="font-bold">{r.price}</span>
              </div>
            ))}
          </div>
          <a href={`tel:${String(c.phone || '')}`} style={{ backgroundColor: primary }} className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white">
            <Phone className="w-4 h-4" /> Call Service Provider
          </a>
        </div>
      );
    }

    // 22. Social Media Link Page
    if (mType === 'social_media_link_page') {
      const links = Array.isArray(c.links) ? (c.links as Array<{ label: string; url: string }>) : [];
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 text-center space-y-4">
          <h1 className="text-xl font-bold">{String(c.handleName || qr.title)}</h1>
          <p className="text-xs text-[#525866]">{String(c.bio || '')}</p>
          <div className="space-y-2.5 text-left">
            {links.map((lk, i) => (
              <a key={i} href={lk.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] px-4 py-3 text-sm font-semibold hover:border-[#0F4C3A]">
                <span>{lk.label}</span>
                <ExternalLink className="w-4 h-4 text-[#0F4C3A]" />
              </a>
            ))}
          </div>
        </div>
      );
    }

    // 24. WhatsApp Direct Chat
    if (mType === 'whatsapp_direct_chat') {
      const num = String(c.whatsappNumber || '').replace(/[^0-9]/g, '');
      const topics = Array.isArray(c.quickTopics) ? (c.quickTopics as string[]) : [];
      return (
        <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4">
          <MessageCircle className="w-7 h-7 text-[#0F4C3A]" />
          <h1 className="text-xl font-bold">{String(c.businessName || qr.title)}</h1>
          <p className="text-sm text-[#525866]">{String(c.prefilledMessage || '')}</p>
          <div className="space-y-2">
            {topics.map((t) => (
              <a
                key={t}
                href={`https://wa.me/${num}?text=${encodeURIComponent(`${String(c.prefilledMessage || '')} — Topic: ${t}`)}`}
                target="_blank"
                rel="noreferrer"
                style={{ backgroundColor: primary }}
                className="flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold text-white"
              >
                <span>{t}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>
      );
    }

    // 25. Asset Information QR (and fallback)
    return (
      <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-3">
        <p className="font-mono text-xs text-[#0F4C3A]">ASSET TAG: {String(c.assetTag || qr.shortCode)}</p>
        <h1 className="text-xl font-bold">{String(c.assetName || qr.title)}</h1>
        <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] p-4 text-xs space-y-1.5">
          <p><strong>Serial Number:</strong> {String(c.serialNumber || '—')}</p>
          <p><strong>Department:</strong> {String(c.department || '—')}</p>
          <p><strong>Custodian:</strong> {String(c.custodian || '—')}</p>
          <p><strong>Purchase Date:</strong> {String(c.purchaseDate || '—')}</p>
          <p><strong>Next Service:</strong> {String(c.nextServiceDate || '—')}</p>
          {Boolean(c.notes) && <p><strong>Notes:</strong> {String(c.notes)}</p>}
        </div>
        {submission ? (
          <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Maintenance log recorded ({submission.referenceCode})</p>
        ) : (
          <form onSubmit={submitForm} className="space-y-2 pt-2 border-t border-[#EFECE4]">
            <input required placeholder="Technician Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs" />
            <input required placeholder="Inspection / Maintenance Note" value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs" />
            <button style={{ backgroundColor: primary }} className="w-full rounded-lg py-2 text-xs font-semibold text-white">Log Maintenance Entry</button>
          </form>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] py-8 px-4">
      <div className="max-w-md mx-auto">
        <div className="mb-4 flex items-center justify-between text-xs text-[#525866]">
          <span className="font-semibold text-[#111315]">
            {brand.whiteLabelEnabled ? brand.clientBusinessName || brand.agencyName : 'AR Website Creators'}
          </span>
          <span className="font-mono">/q/{qr.shortCode}</span>
        </div>

        {renderModuleBody()}

        <p className="mt-6 text-center text-[11px] text-[#525866]">
          {brand.whiteLabelEnabled ? brand.footerText || brand.agencyName : 'Powered by AR Website Creators'}
        </p>
      </div>
    </div>
  );
}
