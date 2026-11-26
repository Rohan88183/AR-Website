import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Phone, MessageCircle, Mail, ArrowUpRight, Layers } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface ResellerSiteData {
  reseller: {
    agency_name: string;
    slug: string;
    brand_primary_color: string;
    brand_accent_color: string;
    logo_url?: string;
    footer_text?: string;
    support_email?: string;
    support_phone?: string;
    support_whatsapp?: string;
    white_label_enabled: number;
    agency_site_config: {
      headline?: string;
      subheadline?: string;
      ctaText?: string;
      services?: Array<{ title: string; price: string; desc: string }>;
    };
  };
  publishedSites: Array<{ id: string; slug: string; business_name: string; seo_description?: string }>;
}

export function ResellerSitePage() {
  const { resellerSlug } = useParams();
  const [data, setData] = useState<ResellerSiteData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!resellerSlug) return;
    apiFetch<ResellerSiteData>(`/api/public/reseller-site/${resellerSlug}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Agency site not found'));
  }, [resellerSlug]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] p-6">
        <div className="max-w-md text-center rounded-2xl border border-[#E5E1D8] bg-white p-8">
          <h1 className="font-bold text-lg text-[#111315]">Agency Site Unavailable</h1>
          <p className="text-sm text-[#525866] mt-2">{error}</p>
          <Link to="/" className="inline-block mt-4 text-sm font-semibold text-[#0F4C3A] underline">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#525866]">Loading white-label agency storefront...</div>;
  }

  const r = data.reseller;
  const primary = r.brand_primary_color || '#0F4C3A';
  const cfg = r.agency_site_config || {};
  const wa = (r.support_whatsapp || '').replace(/[^0-9]/g, '');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111315]">
      <header className="bg-white border-b border-[#E5E1D8] sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {r.logo_url ? (
              <img src={r.logo_url} alt={r.agency_name} className="w-9 h-9 rounded-lg object-cover border border-[#E5E1D8]" />
            ) : (
              <span style={{ backgroundColor: primary }} className="w-9 h-9 rounded-lg text-white flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </span>
            )}
            <span className="font-bold text-base">{r.agency_name}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to={`/login?agency=${r.slug}`}
              className="rounded-lg border border-[#D7D1C5] px-3.5 py-2 text-xs font-semibold hover:bg-[#F2EFE9]"
            >
              Client / Partner Login
            </Link>
            {wa && (
              <a
                href={`https://wa.me/${wa}`}
                target="_blank"
                rel="noreferrer"
                style={{ backgroundColor: primary }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </a>
            )}
          </div>
        </div>
      </header>

      <section className="py-16 lg:py-24 border-b border-[#E5E1D8] bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <span style={{ color: primary }} className="inline-block font-mono text-xs uppercase tracking-widest mb-3">
            Digital Business Solutions
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#111315] leading-tight max-w-3xl">
            {cfg.headline || `Digital storefronts & QR automation by ${r.agency_name}.`}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#525866] max-w-2xl leading-relaxed">
            {cfg.subheadline || 'Modern mini websites, dynamic QR menus, digital business cards, and lead capture workflows tailored for local businesses.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {wa && (
              <a
                href={`https://wa.me/${wa}`}
                target="_blank"
                rel="noreferrer"
                style={{ backgroundColor: primary }}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
              >
                {cfg.ctaText || 'Connect with Our Agency'} <ArrowUpRight className="w-4 h-4" />
              </a>
            )}
            {r.support_phone && (
              <a
                href={`tel:${r.support_phone}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D7D1C5] bg-[#FAF9F6] px-5 py-3 text-sm font-semibold"
              >
                <Phone className="w-4 h-4" /> {r.support_phone}
              </a>
            )}
          </div>
        </div>
      </section>

      {Array.isArray(cfg.services) && cfg.services.length > 0 && (
        <section className="py-14 border-b border-[#E5E1D8]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <h2 className="font-serif text-2xl sm:text-3xl mb-6">Agency Packages</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {cfg.services.map((s, i) => (
                <div key={i} className="rounded-2xl border border-[#E5E1D8] bg-white p-6 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-base">{s.title}</h3>
                    <p style={{ color: primary }} className="text-xl font-bold mt-2 tabular-nums">{s.price}</p>
                    <p className="text-sm text-[#525866] mt-2 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {data.publishedSites.length > 0 && (
        <section className="py-14 flex-1">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <h2 className="font-serif text-2xl sm:text-3xl mb-6">Live Client Deployments</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.publishedSites.map((site) => (
                <Link
                  key={site.id}
                  to={`/r/${r.slug}/${site.slug}`}
                  className="rounded-xl border border-[#E5E1D8] bg-white p-5 hover:border-[#0F4C3A] transition-colors flex flex-col justify-between"
                >
                  <div>
                    <h3 className="font-semibold text-base text-[#111315]">{site.business_name}</h3>
                    {site.seo_description && <p className="text-xs text-[#525866] mt-1.5 line-clamp-2">{site.seo_description}</p>}
                  </div>
                  <span style={{ color: primary }} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold">
                    Visit Mini Website <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="bg-[#0E1113] text-[#FAF9F6] py-8 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <p>{r.footer_text || `© ${new Date().getFullYear()} ${r.agency_name}`}</p>
          <div className="flex items-center gap-4">
            {r.support_email && (
              <a href={`mailto:${r.support_email}`} className="inline-flex items-center gap-1 hover:text-white">
                <Mail className="w-3.5 h-3.5" /> {r.support_email}
              </a>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
