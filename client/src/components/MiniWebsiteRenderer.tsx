import React, { useState } from 'react';
import { Phone, MessageCircle, MapPin, CheckCircle2, Send, ExternalLink } from 'lucide-react';
import { apiFetch } from '../lib/api';

export interface WebsiteTheme {
  primaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  surfaceColor?: string;
  textColor?: string;
  fontFamily?: string;
  layoutStyle?: string;
  logoUrl?: string;
  coverImageUrl?: string;
}

export interface WebsiteSection {
  id: string;
  section_type: string;
  title?: string;
  sort_order?: number;
  is_visible: boolean;
  content: Record<string, unknown>;
}

interface RendererProps {
  websiteId?: string;
  businessName: string;
  theme: WebsiteTheme;
  sections: WebsiteSection[];
  customFooter?: string;
  resellerBrand?: {
    agency_name?: string;
    white_label_enabled?: boolean | number;
    footer_text?: string;
  };
  previewMode?: 'desktop' | 'mobile';
  isLive?: boolean;
}

export function MiniWebsiteRenderer({
  websiteId,
  businessName,
  theme,
  sections,
  customFooter,
  resellerBrand,
  previewMode = 'desktop',
  isLive = false,
}: RendererProps) {
  const [leadForm, setLeadForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [leadStatus, setLeadStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [leadError, setLeadError] = useState('');

  const primary = theme.primaryColor || '#0F4C3A';
  const accent = theme.accentColor || '#B45309';
  const bg = theme.backgroundColor || '#FAF9F6';
  const surface = theme.surfaceColor || '#FFFFFF';
  const ink = theme.textColor || '#111315';
  const isMobile = previewMode === 'mobile';

  const visibleSections = sections.filter((s) => s.is_visible !== false);

  const contactSec = visibleSections.find((s) => s.section_type === 'contact');
  const contactPhone = String(contactSec?.content?.phone || '');
  const contactWa = String(contactSec?.content?.whatsapp || '').replace(/[^0-9]/g, '');

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLive || !websiteId) {
      setLeadStatus('sent');
      return;
    }
    setLeadStatus('submitting');
    setLeadError('');
    try {
      await apiFetch(`/api/public/mini-site/${websiteId}/lead`, {
        method: 'POST',
        body: JSON.stringify(leadForm),
      });
      setLeadStatus('sent');
      setLeadForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setLeadStatus('error');
      setLeadError(err instanceof Error ? err.message : 'Unable to send inquiry');
    }
  };

  return (
    <div
      style={{
        backgroundColor: bg,
        color: ink,
        fontFamily: theme.fontFamily || 'Plus Jakarta Sans, sans-serif',
      }}
      className={`min-h-full flex flex-col ${isMobile ? 'max-w-[390px] mx-auto border border-[#D4CFC4] rounded-[28px] overflow-hidden shadow-xl' : 'w-full'}`}
    >
      {/* Mini Site Header */}
      <header style={{ backgroundColor: surface }} className="border-b border-black/10 px-5 py-3.5 flex items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          {theme.logoUrl ? (
            <img src={theme.logoUrl} alt={businessName} className="w-8 h-8 rounded-md object-cover border border-black/10 shrink-0" />
          ) : (
            <span
              style={{ backgroundColor: primary }}
              className="w-8 h-8 rounded-md text-white font-bold text-xs flex items-center justify-center shrink-0"
            >
              {businessName.slice(0, 2).toUpperCase()}
            </span>
          )}
          <span className="font-bold text-sm truncate">{businessName}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {contactPhone && (
            <a
              href={`tel:${contactPhone}`}
              style={{ borderColor: primary, color: primary }}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
            >
              <Phone className="w-3.5 h-3.5" />
              {!isMobile && 'Call'}
            </a>
          )}
          {contactWa && (
            <a
              href={`https://wa.me/${contactWa}`}
              target="_blank"
              rel="noreferrer"
              style={{ backgroundColor: primary }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {!isMobile && 'WhatsApp'}
            </a>
          )}
        </div>
      </header>

      <div className="flex-1 divide-y divide-black/5">
        {visibleSections.map((sec) => {
          const c = sec.content || {};

          if (sec.section_type === 'hero') {
            const cover = String(c.coverImage || theme.coverImageUrl || '');
            return (
              <section key={sec.id} className="relative px-6 py-12 md:py-16" style={{ backgroundColor: cover ? '#0E1113' : bg, color: cover ? '#FFFFFF' : ink }}>
                {cover && <img src={cover} alt="" className="absolute inset-0 w-full h-full object-cover opacity-35" />}
                <div className="relative max-w-4xl mx-auto">
                  {Boolean(c.eyebrow) && (
                    <span
                      style={{ color: cover ? '#FDE68A' : accent }}
                      className="inline-block text-[11px] font-mono uppercase tracking-widest mb-3"
                    >
                      {String(c.eyebrow)}
                    </span>
                  )}
                  <h1 className={`${isMobile ? 'text-2xl' : 'text-3xl md:text-4xl'} font-bold tracking-tight leading-tight`}>
                    {String(c.headline || businessName)}
                  </h1>
                  {Boolean(c.subheadline) && (
                    <p className={`mt-3 ${isMobile ? 'text-sm' : 'text-base'} opacity-85 max-w-2xl leading-relaxed`}>
                      {String(c.subheadline)}
                    </p>
                  )}
                  <div className="mt-6 flex flex-wrap gap-3">
                    {Boolean(c.ctaLabel) && (
                      <a
                        href={String(c.ctaHref || '#inquiry')}
                        style={{ backgroundColor: primary }}
                        className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
                      >
                        {String(c.ctaLabel)}
                      </a>
                    )}
                    {contactWa && (
                      <a
                        href={`https://wa.me/${contactWa}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 px-4 py-2.5 text-sm font-semibold"
                      >
                        <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.section_type === 'about') {
            const highlights = Array.isArray(c.highlights) ? (c.highlights as string[]) : [];
            return (
              <section key={sec.id} className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <p style={{ color: accent }} className="text-[11px] font-mono uppercase tracking-widest mb-1.5">
                    {sec.title || 'About'}
                  </p>
                  <h2 className="text-xl font-bold mb-3">{String(c.heading || 'About Us')}</h2>
                  <p className="text-sm opacity-80 leading-relaxed">{String(c.body || '')}</p>
                  {highlights.length > 0 && (
                    <ul className={`mt-5 grid ${isMobile ? 'grid-cols-1' : 'grid-cols-3'} gap-3`}>
                      {highlights.map((h, i) => (
                        <li key={i} style={{ backgroundColor: surface }} className="rounded-lg border border-black/10 p-3 text-xs font-medium flex items-start gap-2">
                          <CheckCircle2 style={{ color: primary }} className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          }

          if (sec.section_type === 'services') {
            const items = Array.isArray(c.items) ? (c.items as Array<{ name: string; description: string; price?: string }>) : [];
            return (
              <section key={sec.id} className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <p style={{ color: accent }} className="text-[11px] font-mono uppercase tracking-widest mb-1.5">
                    {sec.title || 'Offerings'}
                  </p>
                  <h2 className="text-xl font-bold mb-5">{String(c.heading || 'Products & Services')}</h2>
                  <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
                    {items.map((item, idx) => (
                      <div key={idx} style={{ backgroundColor: surface }} className="rounded-xl border border-black/10 p-4 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold text-sm">{item.name}</h3>
                            {item.price && (
                              <span style={{ color: primary }} className="text-xs font-bold tabular-nums shrink-0">
                                {item.price}
                              </span>
                            )}
                          </div>
                          <p className="text-xs opacity-75 mt-1.5 leading-relaxed">{item.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.section_type === 'pricing') {
            const plans = Array.isArray(c.plans) ? (c.plans as Array<{ name: string; price: string; features?: string[] }>) : [];
            return (
              <section key={sec.id} className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <p style={{ color: accent }} className="text-[11px] font-mono uppercase tracking-widest mb-1.5">
                    {sec.title || 'Pricing'}
                  </p>
                  <h2 className="text-xl font-bold mb-5">{String(c.heading || 'Packages & Rates')}</h2>
                  <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
                    {plans.map((pl, idx) => (
                      <div key={idx} style={{ backgroundColor: surface }} className="rounded-xl border border-black/10 p-5">
                        <div className="flex items-baseline justify-between gap-2 border-b border-black/10 pb-3 mb-3">
                          <h3 className="font-bold text-sm">{pl.name}</h3>
                          <span style={{ color: primary }} className="font-bold text-base tabular-nums">{pl.price}</span>
                        </div>
                        <ul className="space-y-1.5 text-xs opacity-80">
                          {(pl.features || []).map((f, fi) => (
                            <li key={fi} className="flex items-center gap-2">
                              <CheckCircle2 style={{ color: primary }} className="w-3.5 h-3.5 shrink-0" />
                              {f}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.section_type === 'gallery') {
            const images = Array.isArray(c.images) ? (c.images as Array<{ url: string; caption?: string }>) : [];
            return (
              <section key={sec.id} className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <h2 className="text-xl font-bold mb-4">{String(c.heading || 'Gallery')}</h2>
                  <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
                    {images.map((img, i) => (
                      <figure key={i} style={{ backgroundColor: surface }} className="rounded-xl overflow-hidden border border-black/10">
                        {img.url && <img src={img.url} alt={img.caption || ''} className="w-full h-44 object-cover" />}
                        {img.caption && <figcaption className="px-3 py-2 text-xs opacity-75">{img.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.section_type === 'testimonials') {
            const items = Array.isArray(c.items) ? (c.items as Array<{ author: string; role?: string; quote: string }>) : [];
            return (
              <section key={sec.id} className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <h2 className="text-xl font-bold mb-4">{String(c.heading || 'Client Feedback')}</h2>
                  <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
                    {items.map((t, i) => (
                      <blockquote key={i} style={{ backgroundColor: surface }} className="rounded-xl border border-black/10 p-4">
                        <p className="text-sm italic opacity-90">“{t.quote}”</p>
                        <footer className="mt-3 text-xs font-semibold">
                          {t.author} {t.role && <span className="opacity-65 font-normal">• {t.role}</span>}
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.section_type === 'contact') {
            const socials = (c.socials || {}) as Record<string, string>;
            return (
              <section key={sec.id} className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <h2 className="text-xl font-bold mb-4">{sec.title || 'Contact & Location'}</h2>
                  <div style={{ backgroundColor: surface }} className="rounded-xl border border-black/10 p-5 space-y-3 text-sm">
                    {Boolean(c.address) && (
                      <div className="flex items-start gap-2.5">
                        <MapPin style={{ color: primary }} className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{String(c.address)}</span>
                      </div>
                    )}
                    {Boolean(c.phone) && (
                      <div className="flex items-center gap-2.5">
                        <Phone style={{ color: primary }} className="w-4 h-4 shrink-0" />
                        <a href={`tel:${String(c.phone)}`} className="font-medium underline-offset-2 hover:underline">
                          {String(c.phone)}
                        </a>
                      </div>
                    )}
                    <div className="pt-2 flex flex-wrap gap-2">
                      {Boolean(c.mapsUrl) && (
                        <a
                          href={String(c.mapsUrl)}
                          target="_blank"
                          rel="noreferrer"
                          style={{ borderColor: primary, color: primary }}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                        >
                          Open Google Maps <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {Object.entries(socials)
                        .filter(([, url]) => Boolean(url))
                        .map(([network, url]) => (
                          <a
                            key={network}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-black/5 px-3 py-1.5 text-xs font-medium capitalize"
                          >
                            {network}
                          </a>
                        ))}
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (sec.section_type === 'inquiry') {
            return (
              <section key={sec.id} id="inquiry" className="px-6 py-10">
                <div className="max-w-4xl mx-auto">
                  <div style={{ backgroundColor: surface }} className="rounded-xl border border-black/10 p-6">
                    <h2 className="text-lg font-bold mb-1">{String(c.heading || 'Send an Inquiry')}</h2>
                    <p className="text-xs opacity-70 mb-4">Submit your details below for a direct callback.</p>
                    {leadStatus === 'sent' ? (
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 text-sm">
                        Thank you. Your inquiry has been recorded{isLive ? ' and routed to the business desk' : ' (preview mode)'}.
                      </div>
                    ) : (
                      <form onSubmit={handleInquiry} className="space-y-3">
                        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                          <input
                            required
                            placeholder="Your Name"
                            value={leadForm.name}
                            onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                            className="rounded-lg border border-black/15 px-3 py-2 text-sm bg-white"
                          />
                          <input
                            required
                            placeholder="Phone / WhatsApp"
                            value={leadForm.phone}
                            onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                            className="rounded-lg border border-black/15 px-3 py-2 text-sm bg-white"
                          />
                        </div>
                        <input
                          type="email"
                          placeholder="Email (optional)"
                          value={leadForm.email}
                          onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                          className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm bg-white"
                        />
                        <textarea
                          rows={3}
                          placeholder="How can we assist you?"
                          value={leadForm.message}
                          onChange={(e) => setLeadForm({ ...leadForm, message: e.target.value })}
                          className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm bg-white"
                        />
                        {leadError && <p className="text-xs text-red-600">{leadError}</p>}
                        <button
                          type="submit"
                          disabled={leadStatus === 'submitting'}
                          style={{ backgroundColor: primary }}
                          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                        >
                          <Send className="w-4 h-4" />
                          {leadStatus === 'submitting' ? 'Sending...' : String(c.submitLabel || 'Send Inquiry')}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          return null;
        })}
      </div>

      {/* Footer respecting white-label agency branding */}
      <footer className="px-6 py-6 border-t border-black/10 text-xs opacity-75 text-center">
        <p>{customFooter || `© ${new Date().getFullYear()} ${businessName}`}</p>
        {resellerBrand?.white_label_enabled && resellerBrand.footer_text && (
          <p className="mt-1 opacity-75">{resellerBrand.footer_text}</p>
        )}
      </footer>
    </div>
  );
}
