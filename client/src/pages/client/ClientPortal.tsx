import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, ExternalLink, Layers } from 'lucide-react';
import { apiFetch, formatDate } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { QrPreviewCard } from '../../components/QrPreviewCard';

export function ClientPortal() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  const load = () => {
    apiFetch('/api/client/overview')
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load client portal'));
  };

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'end_client') {
      navigate('/');
      return;
    }
    load();
  }, [user]);

  if (error) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-red-600">{error}</div>;
  }
  if (!data) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#525866]">Loading your business portal...</div>;
  }

  const { client, reseller, websites, qrCodes, leads, entries } = data;
  const primary = reseller?.brand_primary_color || '#0F4C3A';

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111315]">
      <header className="bg-white border-b border-[#E5E1D8] px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {reseller?.logo_url ? (
            <img src={reseller.logo_url} alt={reseller.agency_name} className="w-8 h-8 rounded object-cover" />
          ) : (
            <span style={{ backgroundColor: primary }} className="w-8 h-8 rounded-lg text-white flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </span>
          )}
          <div>
            <p className="font-bold text-sm">{client.business_name}</p>
            <p className="text-[11px] text-[#525866]">Managed by {reseller?.agency_name}</p>
          </div>
        </div>
        <button type="button" onClick={() => { logout(); navigate(`/login?agency=${reseller?.slug || ''}`); }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525866] hover:text-[#111315]">
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Websites */}
        <section>
          <h2 className="font-serif text-2xl mb-4">Your Mini Websites</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {websites.map((w: any) => (
              <div key={w.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-base">{w.business_name}</p>
                  <p className="text-xs text-[#525866] mt-0.5">Status: <strong className="uppercase">{w.status}</strong> • {w.visit_count} visits</p>
                </div>
                {w.status === 'published' && (
                  <Link to={`/r/${reseller.slug}/${w.slug}`} target="_blank" style={{ backgroundColor: primary }} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white">
                    Open Site <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            ))}
            {websites.length === 0 && <p className="text-xs text-[#525866]">No mini websites provisioned yet.</p>}
          </div>
        </section>

        {/* QR Tools */}
        <section>
          <h2 className="font-serif text-2xl mb-4">Your Active QR Tools</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {qrCodes.map((q: any) => (
              <div key={q.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-4 space-y-2">
                <p className="font-semibold text-sm">{q.title}</p>
                <p className="text-xs text-[#525866]">{q.scan_count} total scans</p>
                <QrPreviewCard shortCode={q.short_code} size={140} />
              </div>
            ))}
          </div>
        </section>

        {/* Leads */}
        <section className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
          <h2 className="font-serif text-2xl mb-4">Customer Leads &amp; Inquiries</h2>
          <div className="divide-y divide-[#EFECE4] text-xs">
            {leads.map((l: any) => (
              <div key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">{l.name} ({l.phone || l.email})</p>
                  <p className="text-[#525866] mt-0.5">{l.message} • {formatDate(l.created_at)}</p>
                </div>
                <select
                  value={l.status}
                  onChange={async (e) => {
                    await apiFetch(`/api/client/leads/${l.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                    load();
                  }}
                  className="rounded border border-[#D7D1C5] px-2.5 py-1.5 bg-white"
                >
                  {['new', 'contacted', 'qualified', 'converted'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            ))}
            {leads.length === 0 && <p className="text-[#525866]">No leads received yet.</p>}
          </div>
        </section>

        {/* Operational Entries */}
        {entries.length > 0 && (
          <section className="rounded-2xl border border-[#E5E1D8] bg-white p-6">
            <h2 className="font-serif text-2xl mb-4">Queue Tokens, Visitor Passes &amp; Requests</h2>
            <div className="space-y-2 text-xs">
              {entries.map((ent: any) => (
                <div key={ent.id} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono font-bold mr-2">{ent.reference_code}</span>
                    <span className="uppercase px-2 py-0.5 rounded bg-white border border-[#E5E1D8]">{ent.status}</span>
                    <p className="text-[#525866] mt-1 font-mono text-[11px]">{JSON.stringify(ent.payload)}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {['approved', 'serving', 'completed', 'resolved', 'rejected'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/client/module-entries/${ent.id}`, { method: 'PATCH', body: JSON.stringify({ status: st }) });
                          load();
                        }}
                        className="rounded border border-[#D7D1C5] bg-white px-2 py-1 capitalize hover:bg-[#0F4C3A] hover:text-white"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
