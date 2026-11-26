import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Globe,
  LayoutTemplate,
  QrCode,
  ShieldCheck,
  Building2,
  ChevronDown,
  Smartphone,
  Monitor,
  Layers,
} from 'lucide-react';
import { PublicLayout } from '../../components/PublicLayout';
import { MiniWebsiteRenderer } from '../../components/MiniWebsiteRenderer';
import { QrPreviewCard } from '../../components/QrPreviewCard';
import { apiFetch, formatInr } from '../../lib/api';

interface Pkg {
  id: string;
  code: string;
  name: string;
  tagline: string;
  price_inr: number;
  renewal_price_inr: number;
  duration_days: number;
  hosting_terms: string;
  domain_terms: string;
  is_featured: number;
  features: Array<{ feature_key: string; feature_label: string; display_value: string; is_enabled: number }>;
}

interface ModuleItem {
  key: string;
  number: number;
  name: string;
  category: string;
  short_desc: string;
}

interface TemplateItem {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string;
  default_theme: Record<string, string>;
  default_sections: Array<{ section_type: string; title: string; is_visible: boolean; content: Record<string, unknown> }>;
}

export function HomePage() {
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [gstDisclosure, setGstDisclosure] = useState('');
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [faqs, setFaqs] = useState<Array<{ q: string; a: string }>>([]);
  const [demoTab, setDemoTab] = useState<'qr' | 'builder'>('qr');
  const [activeShortCode, setActiveShortCode] = useState('kettle01');
  const [selectedTplIdx, setSelectedTplIdx] = useState(0);
  const [tplPreviewMode, setTplPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeCat, setActiveCat] = useState<string>('All');

  useEffect(() => {
    apiFetch<{ packages: Pkg[]; gstDisclosure: string }>('/api/public/packages').then((d) => {
      setPackages(d.packages);
      setGstDisclosure(d.gstDisclosure);
    });
    apiFetch<{ modules: ModuleItem[] }>('/api/public/modules').then((d) => setModules(d.modules));
    apiFetch<{ templates: TemplateItem[] }>('/api/public/templates').then((d) => setTemplates(d.templates));
    apiFetch<{ faqs: Array<{ q: string; a: string }> }>('/api/public/faqs').then((d) => setFaqs(d.faqs));
  }, []);

  const categories = ['All', ...Array.from(new Set(modules.map((m) => m.category)))];
  const filteredModules = activeCat === 'All' ? modules : modules.filter((m) => m.category === activeCat);
  const activeTemplate = templates[selectedTplIdx];

  return (
    <PublicLayout>
      {/* 2. Hero Section */}
      <section className="relative border-b border-[#E5E1D8] bg-[#FAF9F6] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D7D1C5] bg-white px-3.5 py-1 text-xs font-mono uppercase tracking-wider text-[#0F4C3A] mb-6">
                <span className="w-2 h-2 rounded-full bg-[#0F4C3A]" />
                Multi-Tenant White-Label B2B SaaS
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[58px] leading-[1.06] tracking-tight text-[#111315]">
                Launch your own digital agency platform under your brand.
              </h1>

              <p className="mt-6 text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl">
                AR Website Creators gives agencies and B2B consultants a private-label command center to build client mini-websites, deploy 25 dynamic QR business tools, and manage client billing on your own domain.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0B3B2D] transition-colors"
                >
                  Apply as Reseller Partner <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/pricing"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D7D1C5] bg-white px-6 py-3.5 text-sm font-semibold text-[#111315] hover:bg-[#F2EFE9] transition-colors"
                >
                  Compare 5 Partner Tiers
                </Link>
                <Link
                  to="/r/apex-digital"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0F4C3A] hover:underline"
                >
                  View Live Agency Demo <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 pt-8 border-t border-[#E5E1D8] max-w-xl">
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#111315]">25</p>
                  <p className="text-xs text-[#525866] mt-0.5">Configurable QR &amp; workflow modules</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#111315]">5</p>
                  <p className="text-xs text-[#525866] mt-0.5">Original mini-website templates</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#111315]">3-Tier</p>
                  <p className="text-xs text-[#525866] mt-0.5">Super Admin, Agency &amp; Client isolation</p>
                </div>
              </div>
            </motion.div>

            {/* Right executive console preview card */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl bg-[#0E1113] text-[#FAF9F6] border border-[#23282E] p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#23282E] pb-4 mb-5">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-widest text-[#6EE7B7]">White-Label Topology</p>
                    <p className="text-sm font-semibold mt-0.5">Tenant Domain &amp; Data Isolation</p>
                  </div>
                  <span className="rounded-md bg-[#161B1F] border border-[#2A313A] px-2.5 py-1 text-[11px] font-mono text-[#9CA3AF]">
                    RLS + RBAC
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="rounded-xl bg-[#161B1F] border border-[#23282E] p-3.5">
                    <div className="flex items-center justify-between text-[#9CA3AF] font-mono mb-1">
                      <span>TIER 1 • MASTER PLATFORM</span>
                      <span>arwebsitecreators.com</span>
                    </div>
                    <p className="text-sm font-medium text-white">Packages, KYC Verification, GST &amp; Razorpay Webhooks</p>
                  </div>

                  <div className="rounded-xl bg-[#161B1F] border border-[#0F4C3A] p-3.5">
                    <div className="flex items-center justify-between text-[#6EE7B7] font-mono mb-1">
                      <span>TIER 2 • RESELLER AGENCY</span>
                      <span>resellerdomain.com</span>
                    </div>
                    <p className="text-sm font-medium text-white">Independent Branded Storefront, Client Quotas &amp; Retail Pricing</p>
                  </div>

                  <div className="rounded-xl bg-[#161B1F] border border-[#23282E] p-3.5">
                    <div className="flex items-center justify-between text-[#FBBF24] font-mono mb-1">
                      <span>TIER 3 • END CLIENT</span>
                      <span>/client-business</span>
                    </div>
                    <p className="text-sm font-medium text-white">Published Mini-Site, Dynamic QR Modules &amp; Isolated Client Portal</p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#23282E] flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span>Try live demo accounts inside Sign In</span>
                  <Link to="/login" className="text-[#6EE7B7] font-semibold hover:underline">
                    Open Console →
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Product Demonstration */}
      <section className="py-16 lg:py-20 border-b border-[#E5E1D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">Live Interactive Product Demo</p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#111315]">Inspect working QR modules &amp; mini-sites right now.</h2>
            </div>
            <div className="inline-flex rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-1">
              <button
                type="button"
                onClick={() => setDemoTab('qr')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  demoTab === 'qr' ? 'bg-[#0F4C3A] text-white' : 'text-[#525866] hover:text-[#111315]'
                }`}
              >
                Dynamic QR Modules
              </button>
              <button
                type="button"
                onClick={() => setDemoTab('builder')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  demoTab === 'builder' ? 'bg-[#0F4C3A] text-white' : 'text-[#525866] hover:text-[#111315]'
                }`}
              >
                Mini Website Templates
              </button>
            </div>
          </div>

          {demoTab === 'qr' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-3">
                {[
                  {
                    code: 'kettle01',
                    title: 'Restaurant Digital Menu (The Copper Kettle)',
                    desc: 'Live menu with dietary tags, prices, and table-ready QR code. Updates reflect immediately without reprinting.',
                  },
                  {
                    code: 'apexcard',
                    title: 'Digital Visiting Card with Contact Collection',
                    desc: 'One-tap vCard (.vcf) download plus two-way visitor contact capture directly into the agency CRM.',
                  },
                  {
                    code: 'crestq01',
                    title: 'Queue & Token Management',
                    desc: 'Live digital token dispenser with real-time "Now Serving" status and waiting queue count.',
                  },
                  {
                    code: 'poll2026',
                    title: 'Live Poll & Audience Voting',
                    desc: 'Interactive poll casting votes straight to the server with real-time percentage breakdown.',
                  },
                ].map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setActiveShortCode(item.code)}
                    className={`w-full text-left rounded-xl border p-4 transition-all ${
                      activeShortCode === item.code
                        ? 'border-[#0F4C3A] bg-[#FAF9F6] shadow-sm'
                        : 'border-[#E5E1D8] bg-white hover:border-[#C5BFB2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#111315]">{item.title}</span>
                      <span className="font-mono text-[11px] text-[#0F4C3A] bg-emerald-50 px-2 py-0.5 rounded">/q/{item.code}</span>
                    </div>
                    <p className="text-xs text-[#525866] mt-1.5 leading-relaxed">{item.desc}</p>
                  </button>
                ))}
              </div>
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
                  <QrPreviewCard shortCode={activeShortCode} title={`Dynamic Router • /q/${activeShortCode}`} size={200} />
                  <div className="mt-4 flex items-center justify-between text-xs text-[#525866]">
                    <span>Click “Test” above to open the live interactive module.</span>
                    <Link to={`/m/${activeShortCode}`} className="font-semibold text-[#0F4C3A] hover:underline">
                      Open Module →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {templates.map((tpl, idx) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTplIdx(idx)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        selectedTplIdx === idx
                          ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                          : 'bg-[#FAF9F6] text-[#525866] border-[#E5E1D8] hover:text-[#111315]'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
                <div className="inline-flex rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] p-1">
                  <button
                    type="button"
                    onClick={() => setTplPreviewMode('desktop')}
                    className={`p-1.5 rounded ${tplPreviewMode === 'desktop' ? 'bg-white shadow-sm text-[#0F4C3A]' : 'text-[#525866]'}`}
                    title="Desktop preview"
                  >
                    <Monitor className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTplPreviewMode('mobile')}
                    className={`p-1.5 rounded ${tplPreviewMode === 'mobile' ? 'bg-white shadow-sm text-[#0F4C3A]' : 'text-[#525866]'}`}
                    title="Mobile preview"
                  >
                    <Smartphone className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeTemplate && (
                <div className="rounded-2xl border border-[#E5E1D8] bg-[#F2EFE9] p-4 sm:p-6 max-h-[540px] overflow-y-auto">
                  <MiniWebsiteRenderer
                    businessName={`${activeTemplate.name} Demo`}
                    theme={activeTemplate.default_theme}
                    sections={activeTemplate.default_sections.map((s, i) => ({ ...s, id: `demo-${i}` }))}
                    previewMode={tplPreviewMode}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. Business Solutions Showcase (All 25 Modules) */}
      <section className="py-16 lg:py-20 border-b border-[#E5E1D8] bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">25 Operational Modules</p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#111315]">Every client workflow, backed by dynamic QR routing.</h2>
            </div>
            <Link to="/solutions" className="text-sm font-semibold text-[#0F4C3A] hover:underline shrink-0">
              Explore Full Module Specs →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2 mb-8">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  activeCat === cat
                    ? 'bg-[#111315] text-white border-[#111315]'
                    : 'bg-white text-[#525866] border-[#E5E1D8] hover:border-[#111315]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredModules.map((mod) => (
              <div key={mod.key} className="rounded-xl border border-[#E5E1D8] bg-white p-4 flex flex-col justify-between hover:border-[#0F4C3A]/50 transition-colors">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#525866] mb-2">
                    <span>MODULE #{String(mod.number).padStart(2, '0')}</span>
                    <span className="text-[#0F4C3A]">{mod.category.split(' ')[0]}</span>
                  </div>
                  <h3 className="font-semibold text-sm text-[#111315]">{mod.name}</h3>
                  <p className="mt-1.5 text-xs text-[#525866] leading-relaxed">{mod.short_desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5 & 6. Mini Website Examples + White-Label Reseller Explanation */}
      <section className="py-16 lg:py-20 border-b border-[#E5E1D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-mono uppercase tracking-widest text-[#B45309] mb-2">White-Label Architecture</p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#111315] leading-tight">
              Your agency identity on every URL, login portal, and client footer.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#525866] leading-relaxed">
              When white-label mode is enabled, end clients see your logo, brand palette, support numbers, and custom domain—while AR Website Creators manages the underlying infrastructure, dynamic QR routing, and security isolation.
            </p>

            <div className="mt-8 space-y-3">
              {[
                { path: 'arwebsitecreators.com', role: 'Master Platform Provider (Super Admin & Billing Engine)' },
                { path: 'resellerdomain.com  or  agency.arwebsitecreators.com', role: 'Your Branded Agency Website & Client Login Portal' },
                { path: 'resellerdomain.com/client-business', role: 'Client Published Mini-Website & Connected QR Modules' },
              ].map((tier, idx) => (
                <div key={idx} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-4">
                  <p className="font-mono text-xs font-semibold text-[#0F4C3A]">{tier.path}</p>
                  <p className="text-xs text-[#525866] mt-1">{tier.role}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6 sm:p-8">
              <h3 className="font-semibold text-base text-[#111315] mb-4">5 Industry-Ready Mini-Website Templates</h3>
              <div className="space-y-3">
                {templates.map((tpl) => (
                  <div key={tpl.id} className="rounded-xl border border-[#E5E1D8] bg-white p-4 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-[11px] font-mono uppercase text-[#525866]">{tpl.category}</span>
                      <h4 className="font-semibold text-sm text-[#111315]">{tpl.name}</h4>
                      <p className="text-xs text-[#525866] mt-0.5">{tpl.description}</p>
                    </div>
                    <LayoutTemplate className="w-5 h-5 text-[#0F4C3A] shrink-0" />
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between">
                <Link to="/r/apex-digital/copper-kettle" className="text-xs font-semibold text-[#0F4C3A] hover:underline">
                  Inspect Live Published Client Site →
                </Link>
                <Link to="/mini-website-builder" className="text-xs font-semibold text-[#111315] hover:underline">
                  Explore Visual Builder →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Five Reseller Pricing Packages */}
      <section className="py-16 lg:py-20 border-b border-[#E5E1D8] bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">Partner Licensing</p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#111315]">Five transparent partner packages.</h2>
            <p className="mt-3 text-sm text-[#525866]">{gstDisclosure}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {packages.map((pkg) => {
              const clientLimit = pkg.features.find((f) => f.feature_key === 'client_accounts')?.display_value || '';
              const siteLimit = pkg.features.find((f) => f.feature_key === 'mini_websites')?.display_value || '';
              const qrLimit = pkg.features.find((f) => f.feature_key === 'qr_business_tools')?.display_value || '';
              const storage = pkg.features.find((f) => f.feature_key === 'storage_mb')?.display_value || '';
              const customDomain = pkg.features.find((f) => f.feature_key === 'custom_domain_support')?.display_value || '';
              return (
                <div
                  key={pkg.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between ${
                    pkg.is_featured
                      ? 'border-[#0F4C3A] bg-[#0E1113] text-[#FAF9F6] shadow-lg'
                      : 'border-[#E5E1D8] bg-white text-[#111315]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${pkg.is_featured ? 'text-[#6EE7B7]' : 'text-[#0F4C3A]'}`}>
                        {pkg.name}
                      </span>
                      {Boolean(pkg.is_featured) && (
                        <span className="rounded bg-[#0F4C3A] px-2 py-0.5 text-[10px] font-semibold text-white">Popular</span>
                      )}
                    </div>
                    <p className="text-2xl font-bold tabular-nums">{formatInr(pkg.price_inr)}</p>
                    <p className={`text-[11px] mt-1 ${pkg.is_featured ? 'text-[#9CA3AF]' : 'text-[#525866]'}`}>
                      12-month license • Renewal {formatInr(pkg.renewal_price_inr)}/yr
                    </p>
                    <p className={`text-xs mt-3 leading-relaxed ${pkg.is_featured ? 'text-[#D1D5DB]' : 'text-[#525866]'}`}>
                      {pkg.tagline}
                    </p>

                    <ul className="mt-5 space-y-2 text-xs border-t border-current/10 pt-4">
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> {clientLimit} Clients</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> {siteLimit} Mini Websites</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> {qrLimit}</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> {storage} Storage</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> Domain: {customDomain}</li>
                    </ul>
                  </div>

                  <Link
                    to={`/register?package=${pkg.code}`}
                    className={`mt-6 w-full text-center rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                      pkg.is_featured
                        ? 'bg-[#0F4C3A] text-white hover:bg-[#13614A]'
                        : 'border border-[#D7D1C5] bg-[#FAF9F6] text-[#111315] hover:bg-[#F2EFE9]'
                    }`}
                  >
                    Select {pkg.name.split(' ')[0]}
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#525866]">
            <p>All package durations, renewal rates, storage caps, and domain responsibilities are explicitly disclosed — no hidden lifetime claims.</p>
            <Link to="/pricing" className="font-semibold text-[#0F4C3A] hover:underline shrink-0">
              Full 14-Feature Comparison Matrix →
            </Link>
          </div>
        </div>
      </section>

      {/* 8 & 9. How It Works + Features & Benefits */}
      <section className="py-16 lg:py-20 border-b border-[#E5E1D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">Ecosystem Workflow</p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#111315]">From onboarding to recurring client retainers.</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-14">
            {[
              { step: '01', title: 'Apply & Verify', desc: 'Register your agency with optional GST/Udyam/PAN details. Platform admin reviews and activates your tenant.' },
              { step: '02', title: 'Configure White-Label', desc: 'Upload your logo, pick brand colours, configure your agency website, and point your domain or subdomain.' },
              { step: '03', title: 'Launch Client Assets', desc: 'Create client accounts, customize no-code mini-websites from 5 templates, and provision any of the 25 QR modules.' },
              { step: '04', title: 'Set Your Retail Pricing', desc: 'Charge your local clients your own annual or monthly fee, track leads, and manage renewals from one desk.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-[#E5E1D8] bg-[#FAF9F6] p-6">
                <span className="font-mono text-xs font-bold text-[#0F4C3A]">{item.step}</span>
                <h3 className="font-semibold text-base text-[#111315] mt-2">{item.title}</h3>
                <p className="text-xs text-[#525866] mt-2 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: ShieldCheck, title: 'Strict Multi-Tenant Isolation', desc: 'Row-Level Security and tenant-scoped APIs guarantee resellers and clients never access another tenant’s records or analytics.' },
              { icon: QrCode, title: 'Dynamic QR Redirects', desc: 'Every printed QR routes through /q/:shortCode so destinations and configs update instantly without reprinting collateral.' },
              { icon: Globe, title: 'Server-Verified Billing & Compliance', desc: 'Razorpay webhooks + manual UPI verification, optional GST mode, and clean Payment Receipts when operator GST is inactive.' },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
                <f.icon className="w-5 h-5 text-[#0F4C3A] mb-3" />
                <h3 className="font-semibold text-sm text-[#111315]">{f.title}</h3>
                <p className="text-xs text-[#525866] mt-1.5 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Verified Partner Case Studies Policy (Zero Fake Testimonials) */}
      <section className="py-14 border-b border-[#E5E1D8] bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E5E1D8] bg-white p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">
                <Building2 className="w-4 h-4" /> Partner Verification Standard
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#111315]">Real partner case studies only.</h2>
              <p className="mt-2 text-sm text-[#525866] leading-relaxed">
                We do not publish fabricated reviews or inflated metrics. Verified reseller case studies and client deployment stories are published strictly with explicit partner consent after live onboarding.
              </p>
            </div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-xl border border-[#D7D1C5] bg-[#FAF9F6] px-5 py-3 text-sm font-semibold text-[#111315] hover:bg-[#F2EFE9] shrink-0"
            >
              Request Product Walkthrough <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 11. FAQ Section */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <p className="text-xs font-mono uppercase tracking-widest text-[#0F4C3A] mb-2">Frequently Asked Questions</p>
            <h2 className="font-serif text-3xl text-[#111315]">Operational, compliance &amp; white-label clarity.</h2>
          </div>
          <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
            {faqs.map((item, idx) => (
              <div key={idx} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-semibold text-sm text-[#111315]">{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[#525866] shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && <p className="mt-3 text-sm text-[#525866] leading-relaxed">{item.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
