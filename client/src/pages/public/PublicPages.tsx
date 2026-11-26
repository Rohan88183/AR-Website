import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, ArrowRight, Shield, Layers, QrCode, LayoutTemplate, Send, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { QrPreviewCard } from '../../components/QrPreviewCard';
import { apiFetch, formatInr } from '../../lib/api';

interface Pkg {
  id: string;
  code: string;
  name: string;
  tagline: string;
  price_inr: number;
  setup_fee_inr: number;
  renewal_price_inr: number;
  duration_days: number;
  hosting_terms: string;
  domain_terms: string;
  is_featured: number;
  features: Array<{ feature_key: string; feature_label: string; display_value: string; is_enabled: number }>;
}

interface AddOn {
  id: string;
  code: string;
  name: string;
  description: string;
  price_inr: number;
  unit_label: string;
}

interface ModuleSpec {
  key: string;
  number: number;
  name: string;
  category: string;
  short_desc: string;
  supportsSubmissions: boolean;
  dynamicRedirectRecommended: boolean;
}

function PageHeader({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return (
    <section className="border-b border-[#E5E1D8] bg-[#FAF9F6] py-14 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl">
        <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-3">{eyebrow}</p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#111315] leading-tight">{title}</h1>
        <p className="mt-4 text-base text-[#525866] leading-relaxed">{subtitle}</p>
      </div>
    </section>
  );
}

export function AboutPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="About AR Website Creators"
        title="Infrastructure built for Indian digital agencies & local business operators."
        subtitle="We provide a multi-tenant white-label platform uniting no-code mini-websites, 25 dynamic QR workflows, and transparent reseller governance."
      />
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Layers,
              title: 'Three-Tier Multi-Tenancy',
              body: 'Master platform administration, independent white-label reseller workspaces, and strictly isolated client portals under one relational PostgreSQL/SQL architecture.',
            },
            {
              icon: Shield,
              title: 'Transparent Commercials',
              body: 'We never promise unrealistic lifetime hosting or unlimited free renewals. Package durations, renewal fees, storage quotas, and GST applicability are disclosed upfront.',
            },
            {
              icon: QrCode,
              title: 'Dynamic Operational Tools',
              body: 'Beyond static links, our 25 modules handle live visitor approvals, queue tokens, two-way vCard exchange, complaints, bookings, polls, and lead capture.',
            },
          ].map((c) => (
            <div key={c.title} className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
              <c.icon className="w-5 h-5 text-[#0F4C3A] mb-3" />
              <h2 className="font-semibold text-base text-[#111315]">{c.title}</h2>
              <p className="mt-2 text-sm text-[#525866] leading-relaxed">{c.body}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

export function SolutionsPage() {
  const [modules, setModules] = useState<ModuleSpec[]>([]);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    apiFetch<{ modules: ModuleSpec[] }>('/api/public/modules').then((d) => setModules(d.modules));
  }, []);

  const cats = ['All', ...Array.from(new Set(modules.map((m) => m.category)))];
  const list = category === 'All' ? modules : modules.filter((m) => m.category === category);

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="25 Business Solutions"
        title="Operational QR & micro-app modules built for real local businesses."
        subtitle="Every module includes a dashboard configuration editor, persistent database storage, unique URL, and dynamic /q/:shortCode routing."
      />
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap gap-2 mb-8">
            {cats.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border ${
                  category === c ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]' : 'bg-[#FAF9F6] text-[#525866] border-[#E5E1D8]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {list.map((m) => (
              <div key={m.key} className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-[#525866] mb-2">
                    <span>#{String(m.number).padStart(2, '0')} • {m.category}</span>
                  </div>
                  <h2 className="font-semibold text-base text-[#111315]">{m.name}</h2>
                  <p className="mt-2 text-sm text-[#525866] leading-relaxed">{m.short_desc}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E5E1D8] flex flex-wrap gap-2 text-[11px] font-mono">
                  <span className="rounded bg-white border border-[#E5E1D8] px-2 py-0.5 text-[#0F4C3A]">Dynamic QR</span>
                  {m.supportsSubmissions && (
                    <span className="rounded bg-white border border-[#E5E1D8] px-2 py-0.5 text-[#B45309]">Interactive Storage</span>
                  )}
                  {m.dynamicRedirectRecommended && (
                    <span className="rounded bg-white border border-[#E5E1D8] px-2 py-0.5 text-[#111315]">Redirect Ready</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function QrToolsPublicPage() {
  const samples = [
    { code: 'kettle01', label: 'Restaurant Digital Menu' },
    { code: 'apexcard', label: 'Digital Visiting Card + Contact Sync' },
    { code: 'crestq01', label: 'Queue & Token Management' },
    { code: 'poll2026', label: 'Live Poll & Voting' },
    { code: 'kettle02', label: 'Mini Business Website QR' },
  ];
  const [selected, setSelected] = useState(samples[0].code);

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Dynamic QR Infrastructure"
        title="Update destinations & interactive modules without reprinting physical QR codes."
        subtitle="Every QR tool routes through our dynamic short-code resolver, recording device telemetry and powering live customer interactions."
      />
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-3">
            {samples.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setSelected(s.code)}
                className={`w-full text-left rounded-xl border p-4 flex items-center justify-between ${
                  selected === s.code ? 'border-[#0F4C3A] bg-[#FAF9F6]' : 'border-[#E5E1D8] bg-white'
                }`}
              >
                <span className="font-semibold text-sm">{s.label}</span>
                <span className="font-mono text-xs text-[#0F4C3A]">/q/{s.code}</span>
              </button>
            ))}
            <div className="pt-4">
              <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] px-5 py-3 text-sm font-semibold text-white">
                Provision All 25 Modules for Your Agency <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5">
            <QrPreviewCard shortCode={selected} title={`Live Interactive QR • ${selected}`} size={220} />
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function MiniBuilderPublicPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Visual Mini Website Builder"
        title="Build, preview, and publish client websites without writing code."
        subtitle="Equipped with 5 original industry templates, drag/reorder section controls, logo & cover uploads, desktop/mobile live preview, revision history, and custom domains."
      />
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            'Logo, Cover & Brand Palette Controls',
            'Typography & Layout Selection',
            'Add, Remove & Reorder Sections',
            'Hero, About, Services & Pricing Blocks',
            'Image Gallery & Client Testimonials',
            'WhatsApp, Call, Maps & Lead Inquiry Form',
            'Desktop & Mobile Viewport Toggle',
            'Draft / Publish / Unpublish Lifecycle',
            'Versioned Revision History & 1-Click Restore',
          ].map((feat) => (
            <div key={feat} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-5 flex items-start gap-3">
              <LayoutTemplate className="w-5 h-5 text-[#0F4C3A] shrink-0 mt-0.5" />
              <span className="text-sm font-medium text-[#111315]">{feat}</span>
            </div>
          ))}
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 flex gap-4">
          <Link to="/r/apex-digital/copper-kettle" className="rounded-xl bg-[#0F4C3A] px-5 py-3 text-sm font-semibold text-white">
            View Published Sample Site
          </Link>
          <Link to="/login" className="rounded-xl border border-[#D7D1C5] px-5 py-3 text-sm font-semibold text-[#111315]">
            Test Builder in Reseller Demo
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}

export function ResellerProgramPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="White-Label Reseller Program"
        title="Operate a full-stack digital business agency under your own brand."
        subtitle="Customize your agency portal, domain, login branding, email sender identity, and retail pricing while we power the multi-tenant backend."
      />
      <section className="py-14 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-8">
            <h2 className="font-serif text-2xl text-[#111315] mb-4">White-Label Hierarchy</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="rounded-xl bg-white border border-[#E5E1D8] p-4">
                <p className="font-mono text-xs text-[#525866]">LEVEL 1</p>
                <p className="font-bold mt-1">AR Website Creators</p>
                <p className="text-xs text-[#525866] mt-1">Manages platform infrastructure, reseller approvals, and partner licensing.</p>
              </div>
              <div className="rounded-xl bg-white border border-[#0F4C3A] p-4">
                <p className="font-mono text-xs text-[#0F4C3A]">LEVEL 2 (YOUR AGENCY)</p>
                <p className="font-bold mt-1">resellerdomain.com</p>
                <p className="text-xs text-[#525866] mt-1">Your logo, colors, custom domain, agency website, and independent client pricing.</p>
              </div>
              <div className="rounded-xl bg-white border border-[#E5E1D8] p-4">
                <p className="font-mono text-xs text-[#B45309]">LEVEL 3 (END CLIENT)</p>
                <p className="font-bold mt-1">resellerdomain.com/client</p>
                <p className="text-xs text-[#525866] mt-1">Isolated client mini-website, QR tools, and client-scoped management portal.</p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/register" className="rounded-xl bg-[#0F4C3A] px-6 py-3 text-sm font-semibold text-white">
              Submit Reseller Application
            </Link>
            <Link to="/r/apex-digital" className="rounded-xl border border-[#D7D1C5] px-6 py-3 text-sm font-semibold text-[#111315]">
              Preview Live White-Label Agency Site
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function PricingPage() {
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [gstDisclosure, setGstDisclosure] = useState('');

  useEffect(() => {
    apiFetch<{ packages: Pkg[]; addOns: AddOn[]; gstDisclosure: string }>('/api/public/packages').then((d) => {
      setPackages(d.packages);
      setAddOns(d.addOns);
      setGstDisclosure(d.gstDisclosure);
    });
  }, []);

  const featureKeys = packages[0]?.features.map((f) => ({ key: f.feature_key, label: f.feature_label })) || [];

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Partner Packages & Quotas"
        title="Transparent agency pricing with configurable client entitlements."
        subtitle={gstDisclosure || 'Annual partner licenses with clearly disclosed renewal, hosting, and domain terms.'}
      />

      <section className="py-14 bg-white border-b border-[#E5E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-14">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between ${
                  pkg.is_featured ? 'border-[#0F4C3A] bg-[#0E1113] text-[#FAF9F6]' : 'border-[#E5E1D8] bg-[#FAF9F6]'
                }`}
              >
                <div>
                  <span className={`text-[11px] font-mono uppercase font-bold ${pkg.is_featured ? 'text-[#6EE7B7]' : 'text-[#0F4C3A]'}`}>
                    {pkg.name}
                  </span>
                  <div className="mt-2 text-2xl font-bold tabular-nums">{formatInr(pkg.price_inr)}</div>
                  <div className={`text-xs mt-1 space-y-0.5 ${pkg.is_featured ? 'text-[#9CA3AF]' : 'text-[#525866]'}`}>
                    <p>Setup fee: {formatInr(pkg.setup_fee_inr)}</p>
                    <p>Term: {pkg.duration_days} days</p>
                    <p>Renewal: {formatInr(pkg.renewal_price_inr)}/cycle</p>
                  </div>
                  <p className={`text-xs mt-3 pt-3 border-t border-current/10 leading-relaxed ${pkg.is_featured ? 'text-[#D1D5DB]' : 'text-[#525866]'}`}>
                    {pkg.hosting_terms}
                  </p>
                  <p className={`text-[11px] mt-2 leading-relaxed ${pkg.is_featured ? 'text-[#9CA3AF]' : 'text-[#525866]'}`}>
                    {pkg.domain_terms}
                  </p>
                </div>
                <Link
                  to={`/register?package=${pkg.code}`}
                  className={`mt-5 w-full text-center rounded-xl py-2.5 text-xs font-semibold ${
                    pkg.is_featured ? 'bg-[#0F4C3A] text-white' : 'bg-[#111315] text-white'
                  }`}
                >
                  Choose {pkg.name.split(' ')[0]}
                </Link>
              </div>
            ))}
          </div>

          {/* 14-Feature Comparison Table */}
          <h2 className="font-serif text-2xl text-[#111315] mb-4">Complete Entitlement Comparison</h2>
          <div className="overflow-x-auto rounded-2xl border border-[#E5E1D8]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <th className="p-4 font-semibold text-[#111315]">Feature / Quota</th>
                  {packages.map((p) => (
                    <th key={p.id} className="p-4 font-mono text-xs font-semibold text-[#0F4C3A]">
                      {p.name.replace(' PARTNER', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E1D8]">
                {featureKeys.map((fk) => (
                  <tr key={fk.key} className="hover:bg-[#FAF9F6]/60">
                    <td className="p-4 font-medium text-[#111315]">{fk.label}</td>
                    {packages.map((p) => {
                      const feat = p.features.find((x) => x.feature_key === fk.key);
                      return (
                        <td key={p.id} className="p-4 tabular-nums text-[#525866]">
                          {feat ? (
                            <span className="inline-flex items-center gap-1.5">
                              {feat.is_enabled ? (
                                <Check className="w-3.5 h-3.5 text-[#0F4C3A] shrink-0" />
                              ) : (
                                <Minus className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                              )}
                              {feat.display_value}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add-ons & Upgrade/Downgrade Policy */}
          <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7">
              <h3 className="font-serif text-2xl text-[#111315] mb-4">Optional Add-On Packs</h3>
              <div className="space-y-3">
                {addOns.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#111315]">{a.name}</p>
                      <p className="text-xs text-[#525866] mt-0.5">{a.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm tabular-nums">{formatInr(a.price_inr)}</p>
                      <p className="text-[11px] font-mono text-[#525866]">{a.unit_label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
              <h3 className="font-semibold text-base text-[#111315] mb-3">Upgrades, Downgrades &amp; Disclosures</h3>
              <ul className="space-y-2.5 text-xs text-[#525866] leading-relaxed">
                <li>• <strong className="text-[#111315]">Upgrades:</strong> Upgrade anytime from your Reseller Subscription tab; new limits apply immediately upon server-side payment verification.</li>
                <li>• <strong className="text-[#111315]">Downgrades:</strong> Allowed at renewal boundary provided active client &amp; website counts fit within the target tier quota.</li>
                <li>• <strong className="text-[#111315]">Domains &amp; Hosting:</strong> Managed hosting covers the active 12-month cycle within storage limits. Third-party domain registration fees remain with the domain registrar.</li>
                <li>• <strong className="text-[#111315]">GST Status:</strong> {gstDisclosure}</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  return (
    <PublicLayout>
      <PageHeader
        eyebrow="How It Works"
        title="Step-by-step partner onboarding & client delivery."
        subtitle="Understand how agencies register, get verified, brand their workspace, and publish mini-websites and dynamic QR tools."
      />
      <section className="py-14 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          {[
            ['1. Reseller Application & Optional Tax Details', 'Complete your agency profile with personal, business, and optional PAN/GSTIN/Udyam info.'],
            ['2. Package Purchase & Server-Side Verification', 'Pay via Razorpay or submit a bank/UPI reference. Packages activate strictly after server-side or admin payment verification.'],
            ['3. White-Label Configuration', 'Upload your agency logo, select brand colors, set your subdomain or custom domain CNAME, and publish your agency landing page.'],
            ['4. Client Creation & Website Publishing', 'Create client accounts within your package quota, customize any of the 5 templates, and publish to your agency path or custom domain.'],
            ['5. Dynamic QR Deployment & Lead Collection', 'Generate printable SVG/PNG QR codes for any of the 25 modules. Every scan and inquiry flows into your agency & client analytics.'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
              <h2 className="font-semibold text-base text-[#111315]">{title}</h2>
              <p className="mt-1.5 text-sm text-[#525866]">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

export function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', topic: 'Reseller Partnership', message: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setError('');
    try {
      await apiFetch('/api/public/contact', { method: 'POST', body: JSON.stringify(form) });
      setStatus('sent');
      setForm({ name: '', email: '', phone: '', company: '', topic: 'Reseller Partnership', message: '' });
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Unable to send message');
    }
  };

  return (
    <PublicLayout>
      <PageHeader
        eyebrow="Contact Desk"
        title="Speak with the AR Website Creators partner team."
        subtitle="Questions about package quotas, custom domain mapping, Razorpay onboarding, or enterprise deployments? Write to us below."
      />
      <section className="py-14 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {status === 'sent' ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 flex items-start gap-3 text-emerald-950">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-semibold text-base">Inquiry received</h2>
                <p className="text-sm mt-1">Our partner desk has logged your inquiry in our support queue and will respond shortly.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6 sm:p-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name *</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Work Email *</label>
                  <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2.5 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone / WhatsApp</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Agency / Business Name</label>
                  <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2.5 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Topic</label>
                <select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2.5 text-sm">
                  <option>Reseller Partnership</option>
                  <option>Enterprise Custom Quota</option>
                  <option>Technical &amp; DNS Setup</option>
                  <option>Billing &amp; GST Query</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Message *</label>
                <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] bg-white px-3 py-2.5 text-sm" />
              </div>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button type="submit" disabled={status === 'sending'} className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] px-6 py-3 text-sm font-semibold text-white">
                <Send className="w-4 h-4" /> {status === 'sending' ? 'Submitting...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}

export function FaqPage() {
  const [faqs, setFaqs] = useState<Array<{ q: string; a: string }>>([]);
  useEffect(() => {
    apiFetch<{ faqs: Array<{ q: string; a: string }> }>('/api/public/faqs').then((d) => setFaqs(d.faqs));
  }, []);
  return (
    <PublicLayout>
      <PageHeader eyebrow="Help & Answers" title="Frequently Asked Questions" subtitle="Clear answers on licensing, white-label domains, dynamic QR tools, and billing." />
      <section className="py-14 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          {faqs.map((f, i) => (
            <div key={i} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
              <h2 className="font-semibold text-base text-[#111315]">{f.q}</h2>
              <p className="mt-2 text-sm text-[#525866] leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

export function LegalPage({ kind }: { kind: 'terms' | 'privacy' | 'refund' | 'billing' }) {
  const copy = {
    terms: {
      title: 'Terms & Conditions',
      sections: [
        ['1. Platform License', 'AR Website Creators grants approved reseller partners a non-exclusive, term-bound license (365 days per billing cycle unless otherwise stated) to provision mini-websites and QR business tools for their clients.'],
        ['2. Acceptable Use & Content', 'Resellers and end clients must not publish unlawful, fraudulent, phishing, or infringing pages. Super Admin reserves the right to suspend non-compliant sites or QR codes.'],
        ['3. Package Quotas & Hosting', 'Active accounts are subject to the client, website, QR, and storage limits configured for their active package. Hosting and domain renewals are not lifetime and require active subscription renewal.'],
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      sections: [
        ['1. Data Isolation', 'Each reseller workspace and end-client portal operates under strict tenant isolation. Resellers cannot access another reseller’s client records, leads, or analytics.'],
        ['2. Verification Documents', 'PAN, GST certificates, and identity records uploaded during reseller registration are stored privately, accessible solely to the owning reseller and authorized platform administrators for verification.'],
        ['3. QR Telemetry', 'QR scan telemetry records anonymized IP hashes, device type, and timestamps strictly for aggregate analytics.'],
      ],
    },
    refund: {
      title: 'Refund Policy',
      sections: [
        ['1. Eligibility Window', 'Package setup or license fees may be reviewed for refund within 7 calendar days of activation only if technical provisioning has failed or no client workspaces have been deployed.'],
        ['2. Non-Refundable Items', 'Third-party domain registrations, verified add-on quota consumption, and completed renewal periods are non-refundable unless required by applicable law.'],
        ['3. Processing', 'Approved refunds are initiated via the Super Admin billing desk back to the original Razorpay or bank payment source within 7–10 business days.'],
      ],
    },
    billing: {
      title: 'Billing & Payment Policy',
      sections: [
        ['1. Server-Side Payment Verification', 'No package, add-on, or renewal is activated from client-side UI confirmation alone. All Razorpay checkouts are verified via server-side HMAC signature/webhook, and manual UPI/bank transfers require admin verification.'],
        ['2. GST & Payment Receipts', 'When the platform operator is not GST-registered, GST is not charged and compliant Payment Receipts are issued. GST Tax Invoices (CGST/SGST/IGST) are generated only when verified operator GST configuration is active.'],
        ['3. Renewals & Expiry', 'Annual renewal rates are transparently disclosed per tier. Expired subscriptions suspend new client creation while preserving existing published records during the grace window.'],
      ],
    },
  }[kind];

  return (
    <PublicLayout>
      <PageHeader eyebrow="Compliance & Policies" title={copy.title} subtitle="AR Website Creators governance, privacy, and commercial billing terms." />
      <section className="py-14 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {copy.sections.map(([h, body]) => (
            <div key={h} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
              <h2 className="font-semibold text-base text-[#111315]">{h}</h2>
              <p className="mt-2 text-sm text-[#525866] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
