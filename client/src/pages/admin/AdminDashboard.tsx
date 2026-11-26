import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Package,
  Boxes,
  Globe,
  QrCode,
  ShoppingBag,
  CreditCard,
  Percent,
  FileText,
  Tag,
  Link2,
  LifeBuoy,
  BarChart3,
  FileEdit,
  Bell,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { apiFetch, formatDate, formatInr, getStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';

type AdminTab =
  | 'dashboard'
  | 'resellers'
  | 'clients'
  | 'packages'
  | 'products'
  | 'websites'
  | 'qr'
  | 'orders'
  | 'payments'
  | 'gst'
  | 'invoices'
  | 'coupons'
  | 'domains'
  | 'tickets'
  | 'analytics'
  | 'cms'
  | 'notifications'
  | 'audit'
  | 'settings';

const ADMIN_NAV: Array<{ key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'resellers', label: 'Reseller Management', icon: Building2 },
  { key: 'clients', label: 'Client Management', icon: Users },
  { key: 'packages', label: 'Package Management', icon: Package },
  { key: 'products', label: 'Product Management', icon: Boxes },
  { key: 'websites', label: 'Website Management', icon: Globe },
  { key: 'qr', label: 'QR Tool Management', icon: QrCode },
  { key: 'orders', label: 'Orders', icon: ShoppingBag },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'gst', label: 'GST & Billing', icon: Percent },
  { key: 'invoices', label: 'Invoices & Receipts', icon: FileText },
  { key: 'coupons', label: 'Coupons', icon: Tag },
  { key: 'domains', label: 'Domain Management', icon: Link2 },
  { key: 'tickets', label: 'Support Tickets', icon: LifeBuoy },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'cms', label: 'CMS', icon: FileEdit },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'audit', label: 'Audit Logs', icon: ScrollText },
  { key: 'settings', label: 'Platform Settings', icon: Settings },
];

export function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [dash, setDash] = useState<any>(null);
  const [resellers, setResellers] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [editingPkg, setEditingPkg] = useState<any>(null);
  const [products, setProducts] = useState<{ modules: any[]; addOns: any[] }>({ modules: [], addOns: [] });
  const [websites, setWebsites] = useState<any[]>([]);
  const [qrTools, setQrTools] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [gstConfig, setGstConfig] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [ticketsData, setTicketsData] = useState<{ tickets: any[]; inquiries: any[] }>({ tickets: [], inquiries: [] });
  const [analytics, setAnalytics] = useState<any>(null);
  const [cms, setCms] = useState<{ faqs: any[]; announcement: string }>({ faqs: [], announcement: '' });
  const [notifications, setNotifications] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [platformSettings, setPlatformSettings] = useState<any>(null);

  const [newCoupon, setNewCoupon] = useState({ code: '', discount_type: 'percent', discount_value: '10', max_uses: '50' });
  const [broadcast, setBroadcast] = useState({ title: '', body: '', resellerId: '' });
  const [assignPkgModal, setAssignPkgModal] = useState<{ resellerId: string; packageId: string }>({ resellerId: '', packageId: '' });
  const [ticketReply, setTicketReply] = useState<Record<string, string>>({});

  const loadAll = async () => {
    try {
      const [d, r, c, p, prod, w, q, o, pay, gst, inv, cp, dom, tkt, ana, cmsRes, notif, aud, plat] = await Promise.all([
        apiFetch('/api/admin/dashboard'),
        apiFetch<{ resellers: any[] }>('/api/admin/resellers'),
        apiFetch<{ clients: any[] }>('/api/admin/clients'),
        apiFetch<{ packages: any[] }>('/api/admin/packages'),
        apiFetch<{ modules: any[]; addOns: any[] }>('/api/admin/products'),
        apiFetch<{ websites: any[] }>('/api/admin/websites'),
        apiFetch<{ qrCodes: any[] }>('/api/admin/qr-tools'),
        apiFetch<{ orders: any[] }>('/api/admin/orders'),
        apiFetch<{ payments: any[] }>('/api/admin/payments'),
        apiFetch('/api/admin/gst-billing'),
        apiFetch<{ invoices: any[] }>('/api/admin/invoices'),
        apiFetch<{ coupons: any[] }>('/api/admin/coupons'),
        apiFetch<{ domains: any[] }>('/api/admin/domains'),
        apiFetch<{ tickets: any[]; inquiries: any[] }>('/api/admin/tickets'),
        apiFetch('/api/admin/analytics'),
        apiFetch<{ pages: any[]; announcement: string }>('/api/admin/cms'),
        apiFetch<{ notifications: any[] }>('/api/admin/notifications'),
        apiFetch<{ logs: any[] }>('/api/admin/audit-logs'),
        apiFetch('/api/admin/platform-settings'),
      ]);
      setDash(d);
      setResellers(r.resellers);
      setClients(c.clients);
      setPackages(p.packages);
      setProducts(prod);
      setWebsites(w.websites);
      setQrTools(q.qrCodes);
      setOrders(o.orders);
      setPayments(pay.payments);
      setGstConfig(gst);
      setInvoices(inv.invoices);
      setCoupons(cp.coupons);
      setDomains(dom.domains);
      setTicketsData(tkt);
      setAnalytics(ana);
      const faqPage = cmsRes.pages.find((pg) => pg.slug === 'faqs');
      setCms({ faqs: faqPage ? JSON.parse(faqPage.content) : [], announcement: cmsRes.announcement || '' });
      setNotifications(notif.notifications);
      setAuditLogs(aud.logs);
      setPlatformSettings(plat);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load admin portal');
    }
  };

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'super_admin') {
      navigate('/');
      return;
    }
    loadAll();
  }, [user]);

  const ok = (text: string) => {
    setErr('');
    setMsg(text);
    setTimeout(() => setMsg(''), 4000);
  };

  const fail = (e: unknown) => {
    setMsg('');
    setErr(e instanceof Error ? e.message : 'Action failed');
  };

  const downloadProtectedDoc = async (docId: string, fileName: string) => {
    const res = await fetch(`/api/documents/${docId}`, {
      headers: { Authorization: `Bearer ${getStoredToken()}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] text-[#111315]">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0E1113] text-[#FAF9F6] flex flex-col border-r border-[#23282E] transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4 border-b border-[#23282E] flex items-center justify-between">
          <div>
            <p className="font-bold text-sm">AR WEBSITE CREATORS</p>
            <p className="text-[10px] font-mono uppercase text-[#6EE7B7]">Super Admin Portal</p>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-[#9CA3AF]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {ADMIN_NAV.map((n) => {
            const Icon = n.icon;
            return (
              <button
                key={n.key}
                type="button"
                onClick={() => {
                  setTab(n.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium ${
                  tab === n.key ? 'bg-[#0F4C3A] text-white' : 'text-[#D1D5DB] hover:bg-[#161B1F]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{n.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-[#23282E]">
          <button type="button" onClick={() => { logout(); navigate('/login'); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#9CA3AF] hover:text-white hover:bg-[#161B1F]">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E5E1D8] px-4 sm:px-6 h-14 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-[#E5E1D8]">
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-bold text-sm sm:text-base">{ADMIN_NAV.find((x) => x.key === tab)?.label}</h1>
          </div>
          <span className="text-xs font-mono text-[#0F4C3A] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            Master Governance
          </span>
        </header>

        <main className="p-4 sm:p-6 space-y-5 max-w-7xl w-full mx-auto">
          {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">{msg}</div>}
          {err && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{err}</div>}

          {/* DASHBOARD */}
          {tab === 'dashboard' && dash && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  ['Platform Revenue', formatInr(dash.metrics.platformRevenueInr)],
                  ['Active Resellers', `${dash.metrics.resellersActive} / ${dash.metrics.resellersTotal}`],
                  ['Pending Approvals', dash.metrics.resellersPending],
                  ['Published Mini Sites', dash.metrics.websitesPublished],
                  ['QR Tools / Scans', `${dash.metrics.qrTotal} / ${dash.metrics.totalScans}`],
                ].map(([l, v]) => (
                  <div key={String(l)} className="rounded-2xl border border-[#E5E1D8] bg-white p-4">
                    <p className="text-[11px] font-mono uppercase text-[#525866]">{l}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{v}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                  <h2 className="font-semibold text-sm mb-3">Recent Platform Orders</h2>
                  <div className="space-y-2 text-xs">
                    {dash.recentOrders.map((o: any) => (
                      <div key={o.id} className="flex justify-between py-2 border-b border-[#F2EFE9]">
                        <span><strong className="font-mono">{o.order_number}</strong> • {o.agency_name}</span>
                        <span className="font-bold tabular-nums">{formatInr(o.total_inr)} ({o.status})</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                  <h2 className="font-semibold text-sm mb-3">Recent Audit Trail</h2>
                  <div className="space-y-2 text-xs">
                    {dash.recentAuditLogs.map((a: any) => (
                      <div key={a.id} className="flex justify-between py-2 border-b border-[#F2EFE9]">
                        <span className="font-mono">{a.action}</span>
                        <span className="text-[#525866]">{formatDate(a.created_at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* RESELLER MANAGEMENT */}
          {tab === 'resellers' && (
            <div className="space-y-4">
              {resellers.map((r) => (
                <div key={r.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-base">{r.agency_name}</h3>
                        <span className={`px-2 py-0.5 rounded-full font-mono uppercase text-[10px] ${r.status === 'active' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                          {r.status}
                        </span>
                      </div>
                      <p className="text-[#525866] mt-0.5">
                        Owner: {r.owner_name} ({r.owner_email} • {r.owner_mobile}) • {r.city}, {r.state}
                      </p>
                      <p className="font-mono text-[11px] text-[#525866] mt-1">
                        Type: {r.business_type} • GST: {r.gst_registered ? `${r.gstin || 'Yes'} (Format Valid: ${r.gstin_format_valid ? 'Yes' : 'No'})` : 'Not Registered'} • Udyam: {r.udyam_number || 'No'} • PAN: {r.pan_number || 'Not supplied'}
                      </p>
                      <p className="text-[#0F4C3A] font-semibold mt-1">
                        Plan: {r.active_package_name || 'None'} • Clients: {r.client_count} • Websites: {r.website_count}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['active', 'suspended', 'rejected'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/resellers/${r.id}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: st, verifyBusinessDetails: st === 'active' }),
                            });
                            ok(`Reseller marked ${st}.`);
                            loadAll();
                          }}
                          className={`rounded-lg px-3 py-1.5 font-semibold capitalize border ${
                            st === 'active' ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]' : 'border-[#D7D1C5] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          {st === 'active' ? 'Approve / Activate' : st}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setAssignPkgModal({ resellerId: r.id, packageId: packages[0]?.id || '' })}
                        className="rounded-lg border border-[#0F4C3A] text-[#0F4C3A] px-3 py-1.5 font-semibold"
                      >
                        Assign Package
                      </button>
                    </div>
                  </div>
                  {r.documents?.length > 0 && (
                    <div className="pt-2 border-t border-[#EFECE4] flex flex-wrap gap-2">
                      <span className="font-semibold text-[#525866]">Private Docs:</span>
                      {r.documents.map((doc: any) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => downloadProtectedDoc(doc.id, doc.file_name)}
                          className="rounded border border-[#D7D1C5] bg-[#FAF9F6] px-2.5 py-1 font-mono text-[11px] hover:bg-[#F2EFE9]"
                        >
                          {doc.doc_type}: {doc.file_name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {assignPkgModal.resellerId && (
                <div className="rounded-2xl border-2 border-[#0F4C3A] bg-white p-5 flex flex-wrap items-end gap-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Assign Package</label>
                    <select value={assignPkgModal.packageId} onChange={(e) => setAssignPkgModal({ ...assignPkgModal, packageId: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2 bg-white">
                      {packages.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatInr(p.price_inr)})</option>)}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/resellers/${assignPkgModal.resellerId}/assign-package`, {
                        method: 'POST',
                        body: JSON.stringify({ packageId: assignPkgModal.packageId }),
                      });
                      setAssignPkgModal({ resellerId: '', packageId: '' });
                      ok('Package assigned to reseller.');
                      loadAll();
                    }}
                    className="rounded-xl bg-[#0F4C3A] text-white px-4 py-2 font-semibold"
                  >
                    Confirm Assignment
                  </button>
                  <button type="button" onClick={() => setAssignPkgModal({ resellerId: '', packageId: '' })} className="underline text-[#525866]">Cancel</button>
                </div>
              )}
            </div>
          )}

          {/* CLIENT MANAGEMENT */}
          {tab === 'clients' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Client Business</th>
                    <th className="p-3.5">Owning Reseller</th>
                    <th className="p-3.5">Contact</th>
                    <th className="p-3.5">Assets</th>
                    <th className="p-3.5">Billing Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {clients.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3.5 font-semibold">{c.business_name}</td>
                      <td className="p-3.5">{c.agency_name}</td>
                      <td className="p-3.5">{c.email} • {c.phone}</td>
                      <td className="p-3.5 font-mono">{c.website_count} sites • {c.qr_count} QRs</td>
                      <td className="p-3.5 uppercase font-mono">{c.billing_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* PACKAGE MANAGEMENT (ALL 5 PACKAGES + 14 CONFIGURABLE QUOTAS) */}
          {tab === 'packages' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {packages.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-4 text-xs flex flex-col justify-between">
                    <div>
                      <p className="font-mono font-bold text-[#0F4C3A]">{p.name}</p>
                      <p className="text-lg font-bold mt-1 tabular-nums">{formatInr(p.price_inr)}</p>
                      <p className="text-[#525866]">Renewal: {formatInr(p.renewal_price_inr)} • {p.duration_days}d</p>
                    </div>
                    <button type="button" onClick={() => setEditingPkg(JSON.parse(JSON.stringify(p)))} className="mt-4 rounded-lg border border-[#0F4C3A] text-[#0F4C3A] py-1.5 font-semibold">
                      Edit Quotas &amp; Pricing
                    </button>
                  </div>
                ))}
              </div>

              {editingPkg && (
                <div className="rounded-2xl border-2 border-[#0F4C3A] bg-white p-6 space-y-4 text-xs">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-base">Editing {editingPkg.name}</h3>
                    <button type="button" onClick={() => setEditingPkg(null)} className="underline">Close</button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Price (₹)</label>
                      <input type="number" value={editingPkg.price_inr} onChange={(e) => setEditingPkg({ ...editingPkg, price_inr: Number(e.target.value) })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Setup Fee (₹)</label>
                      <input type="number" value={editingPkg.setup_fee_inr} onChange={(e) => setEditingPkg({ ...editingPkg, setup_fee_inr: Number(e.target.value) })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Renewal Price (₹)</label>
                      <input type="number" value={editingPkg.renewal_price_inr} onChange={(e) => setEditingPkg({ ...editingPkg, renewal_price_inr: Number(e.target.value) })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Duration (Days)</label>
                      <input type="number" value={editingPkg.duration_days} onChange={(e) => setEditingPkg({ ...editingPkg, duration_days: Number(e.target.value) })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input value={editingPkg.hosting_terms} onChange={(e) => setEditingPkg({ ...editingPkg, hosting_terms: e.target.value })} placeholder="Hosting Terms" className="rounded border border-[#D7D1C5] px-3 py-2" />
                    <input value={editingPkg.domain_terms} onChange={(e) => setEditingPkg({ ...editingPkg, domain_terms: e.target.value })} placeholder="Domain Terms" className="rounded border border-[#D7D1C5] px-3 py-2" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[#EFECE4]">
                    {editingPkg.features.map((f: any, idx: number) => (
                      <div key={f.feature_key} className="rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] p-3 space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className="font-semibold">{f.feature_label}</span>
                          <input
                            type="checkbox"
                            checked={Boolean(f.is_enabled)}
                            onChange={(e) => {
                              const next = [...editingPkg.features];
                              next[idx].is_enabled = e.target.checked ? 1 : 0;
                              setEditingPkg({ ...editingPkg, features: next });
                            }}
                          />
                        </div>
                        <div className="flex gap-2">
                          {f.limit_value !== null && (
                            <input
                              type="number"
                              value={f.limit_value}
                              onChange={(e) => {
                                const next = [...editingPkg.features];
                                next[idx].limit_value = Number(e.target.value);
                                setEditingPkg({ ...editingPkg, features: next });
                              }}
                              className="w-20 rounded border border-[#D7D1C5] bg-white px-2 py-1"
                            />
                          )}
                          <input
                            value={f.display_value}
                            onChange={(e) => {
                              const next = [...editingPkg.features];
                              next[idx].display_value = e.target.value;
                              setEditingPkg({ ...editingPkg, features: next });
                            }}
                            className="flex-1 rounded border border-[#D7D1C5] bg-white px-2 py-1"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/packages/${editingPkg.id}`, { method: 'PUT', body: JSON.stringify(editingPkg) });
                      ok('Package pricing & quotas updated.');
                      setEditingPkg(null);
                      loadAll();
                    }}
                    className="rounded-xl bg-[#0F4C3A] text-white px-5 py-2.5 font-semibold"
                  >
                    Save Package Configuration
                  </button>
                </div>
              )}
            </div>
          )}

          {/* PRODUCT & ADD-ON MANAGEMENT */}
          {tab === 'products' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">Add-On Pricing</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {products.addOns.map((a) => (
                    <div key={a.id} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-4 space-y-2">
                      <p className="font-bold">{a.name}</p>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          defaultValue={a.price_inr}
                          onBlur={async (e) => {
                            await apiFetch(`/api/admin/products/addons/${a.id}`, { method: 'PUT', body: JSON.stringify({ price_inr: Number(e.target.value) }) });
                            ok('Add-on price updated.');
                          }}
                          className="w-28 rounded border border-[#D7D1C5] bg-white px-2 py-1"
                        />
                        <span className="text-[#525866]">INR ({a.unit_label})</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">25 Business Solution Modules</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {products.modules.map((m) => (
                    <div key={m.key} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">#{m.number} {m.name}</p>
                        <p className="text-[11px] text-[#525866]">{m.category}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/products/modules/${m.key}`, { method: 'PATCH', body: JSON.stringify({ is_enabled: !m.is_enabled }) });
                          loadAll();
                        }}
                        className={`px-2.5 py-1 rounded font-mono text-[10px] uppercase ${m.is_enabled ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'}`}
                      >
                        {m.is_enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* WEBSITE MANAGEMENT */}
          {tab === 'websites' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Website</th>
                    <th className="p-3.5">Reseller</th>
                    <th className="p-3.5">Visits</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {websites.map((w) => (
                    <tr key={w.id}>
                      <td className="p-3.5 font-semibold">{w.business_name} <span className="font-mono text-[#525866]">(/r/{w.reseller_slug}/{w.slug})</span></td>
                      <td className="p-3.5">{w.agency_name}</td>
                      <td className="p-3.5 tabular-nums">{w.visit_count}</td>
                      <td className="p-3.5">
                        <select
                          value={w.status}
                          onChange={async (e) => {
                            await apiFetch(`/api/admin/websites/${w.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                            loadAll();
                          }}
                          className="rounded border border-[#D7D1C5] px-2 py-1 bg-white"
                        >
                          <option value="published">published</option>
                          <option value="unpublished">unpublished</option>
                          <option value="draft">draft</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* QR TOOL MANAGEMENT */}
          {tab === 'qr' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Title</th>
                    <th className="p-3.5">Short Code</th>
                    <th className="p-3.5">Reseller</th>
                    <th className="p-3.5">Scans</th>
                    <th className="p-3.5">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {qrTools.map((q) => (
                    <tr key={q.id}>
                      <td className="p-3.5 font-semibold">{q.title}</td>
                      <td className="p-3.5 font-mono">/q/{q.short_code}</td>
                      <td className="p-3.5">{q.agency_name}</td>
                      <td className="p-3.5 tabular-nums">{q.scan_count}</td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/qr-tools/${q.id}/toggle`, { method: 'PATCH', body: JSON.stringify({ is_active: !q.is_active }) });
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded font-mono text-[10px] ${q.is_active ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'}`}
                        >
                          {q.is_active ? 'ACTIVE' : 'DISABLED'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Order #</th>
                    <th className="p-3.5">Agency</th>
                    <th className="p-3.5">Item</th>
                    <th className="p-3.5">Total</th>
                    <th className="p-3.5">GST Applied</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3.5 font-mono font-semibold">{o.order_number}</td>
                      <td className="p-3.5">{o.agency_name}</td>
                      <td className="p-3.5">{o.notes}</td>
                      <td className="p-3.5 font-bold tabular-nums">{formatInr(o.total_inr)}</td>
                      <td className="p-3.5 font-mono">{o.gst_applied ? 'Yes' : 'No (Receipt)'}</td>
                      <td className="p-3.5 uppercase font-mono">{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* PAYMENTS VERIFICATION & REFUNDS */}
          {tab === 'payments' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Order #</th>
                    <th className="p-3.5">Agency</th>
                    <th className="p-3.5">Gateway / Ref</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3.5 font-mono">{p.order_number}</td>
                      <td className="p-3.5">{p.agency_name}</td>
                      <td className="p-3.5 font-mono">{p.gateway} • {p.manual_reference || p.gateway_payment_id || p.gateway_order_id}</td>
                      <td className="p-3.5 font-bold tabular-nums">{formatInr(p.amount_inr)}</td>
                      <td className="p-3.5 uppercase font-mono">{p.status}</td>
                      <td className="p-3.5 flex gap-2">
                        {p.status === 'pending_verification' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/payments/${p.id}/verify-manual`, { method: 'POST', body: JSON.stringify({ approve: true }) });
                                ok('Payment verified and package activated!');
                                loadAll();
                              }}
                              className="rounded bg-[#0F4C3A] text-white px-2.5 py-1 font-semibold"
                            >
                              Verify &amp; Activate
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/payments/${p.id}/verify-manual`, { method: 'POST', body: JSON.stringify({ approve: false }) });
                                loadAll();
                              }}
                              className="rounded border border-red-300 text-red-700 px-2.5 py-1"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {p.status === 'verified' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/payments/${p.id}/refund`, { method: 'POST', body: JSON.stringify({ reason: 'Admin issued refund' }) });
                              ok('Refund logged.');
                              loadAll();
                            }}
                            className="rounded border border-[#D7D1C5] px-2.5 py-1"
                          >
                            Issue Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* GST & BILLING COMPLIANCE */}
          {tab === 'gst' && gstConfig && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/api/admin/gst-billing', { method: 'PUT', body: JSON.stringify(gstConfig) });
                  ok('GST & Billing compliance settings saved.');
                  loadAll();
                } catch (e2) {
                  fail(e2);
                }
              }}
              className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4 text-xs max-w-3xl"
            >
              <h2 className="font-semibold text-base">GST &amp; Business Compliance Configuration</h2>
              <p className="text-[#525866]">
                Keep GST disabled until verified operator GSTIN is active. While disabled, orders generate compliant Payment Receipts without charging GST.
              </p>
              <label className="flex items-center gap-2 font-semibold text-sm">
                <input type="checkbox" checked={Boolean(gstConfig.gst_enabled)} onChange={(e) => setGstConfig({ ...gstConfig, gst_enabled: e.target.checked })} />
                Enable Operator GST Tax Invoicing (CGST/SGST/IGST)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Operator Legal Name</label>
                  <input value={gstConfig.operator_name || ''} onChange={(e) => setGstConfig({ ...gstConfig, operator_name: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Operator State</label>
                  <input value={gstConfig.operator_state || ''} onChange={(e) => setGstConfig({ ...gstConfig, operator_state: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Operator GSTIN (Required if GST enabled)</label>
                  <input value={gstConfig.operator_gstin || ''} onChange={(e) => setGstConfig({ ...gstConfig, operator_gstin: e.target.value.toUpperCase() })} className="w-full rounded border border-[#D7D1C5] px-3 py-2 font-mono uppercase" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Udyam Registration (Optional)</label>
                  <input value={gstConfig.udyam_number || ''} onChange={(e) => setGstConfig({ ...gstConfig, udyam_number: e.target.value.toUpperCase() })} className="w-full rounded border border-[#D7D1C5] px-3 py-2 font-mono uppercase" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Receipt Prefix (Non-GST)</label>
                  <input value={gstConfig.invoice_prefix || ''} onChange={(e) => setGstConfig({ ...gstConfig, invoice_prefix: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tax Invoice Prefix (GST)</label>
                  <input value={gstConfig.tax_invoice_prefix || ''} onChange={(e) => setGstConfig({ ...gstConfig, tax_invoice_prefix: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2 font-mono" />
                </div>
              </div>
              <button className="rounded-xl bg-[#0F4C3A] text-white px-5 py-2.5 font-semibold">Save Compliance Settings</button>
            </form>
          )}

          {/* INVOICES */}
          {tab === 'invoices' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Document #</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Buyer</th>
                    <th className="p-3.5">Total</th>
                    <th className="p-3.5">Issued</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="p-3.5 font-mono font-semibold">{inv.invoice_number}</td>
                      <td className="p-3.5 uppercase font-mono">{inv.document_type.replace('_', ' ')}</td>
                      <td className="p-3.5">{inv.buyer_name}</td>
                      <td className="p-3.5 font-bold tabular-nums">{formatInr(inv.total_inr)}</td>
                      <td className="p-3.5 text-[#525866]">{formatDate(inv.issued_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/coupons', { method: 'POST', body: JSON.stringify(newCoupon) });
                  setNewCoupon({ code: '', discount_type: 'percent', discount_value: '10', max_uses: '50' });
                  ok('Coupon created.');
                  loadAll();
                }}
                className="rounded-2xl border border-[#E5E1D8] bg-white p-5 flex flex-wrap gap-3 items-end text-xs"
              >
                <input required placeholder="CODE (e.g. LAUNCH20)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="rounded border border-[#D7D1C5] px-3 py-2 font-mono uppercase" />
                <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="rounded border border-[#D7D1C5] px-3 py-2 bg-white">
                  <option value="percent">Percent (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
                <input required type="number" placeholder="Value" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} className="w-24 rounded border border-[#D7D1C5] px-3 py-2" />
                <input type="number" placeholder="Max Uses" value={newCoupon.max_uses} onChange={(e) => setNewCoupon({ ...newCoupon, max_uses: e.target.value })} className="w-24 rounded border border-[#D7D1C5] px-3 py-2" />
                <button className="rounded-xl bg-[#0F4C3A] text-white px-4 py-2 font-semibold">Create Coupon</button>
              </form>
              <div className="rounded-2xl border border-[#E5E1D8] bg-white divide-y divide-[#EFECE4] text-xs">
                {coupons.map((c) => (
                  <div key={c.id} className="p-4 flex justify-between items-center">
                    <span><strong className="font-mono">{c.code}</strong> — {c.discount_type === 'percent' ? `${c.discount_value}%` : formatInr(c.discount_value)} off (Used {c.used_count}/{c.max_uses || '∞'})</span>
                    <button type="button" onClick={async () => { await apiFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' }); loadAll(); }} className="text-red-600 underline">Delete</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DOMAINS */}
          {tab === 'domains' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white divide-y divide-[#EFECE4] text-xs">
              {domains.map((d) => (
                <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-bold text-sm">{d.domain}</p>
                    <p className="text-[#525866]">{d.agency_name} • Scope: {d.scope}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={async () => { await apiFetch(`/api/admin/domains/${d.id}`, { method: 'PATCH', body: JSON.stringify({ verification_status: 'verified', ssl_status: 'active' }) }); ok('Domain verified.'); loadAll(); }} className="rounded bg-[#0F4C3A] text-white px-3 py-1.5 font-semibold">
                      Mark Verified
                    </button>
                    <button type="button" onClick={async () => { await apiFetch(`/api/admin/domains/${d.id}`, { method: 'PATCH', body: JSON.stringify({ verification_status: 'failed' }) }); loadAll(); }} className="rounded border border-red-300 text-red-700 px-3 py-1.5">
                      Mark Failed
                    </button>
                  </div>
                </div>
              ))}
              {domains.length === 0 && <p className="p-5 text-xs text-[#525866]">No custom domains requested yet.</p>}
            </div>
          )}

          {/* TICKETS & CONTACT INQUIRIES */}
          {tab === 'tickets' && (
            <div className="space-y-6 text-xs">
              <div className="space-y-3">
                <h2 className="font-semibold text-sm">Reseller Support Tickets</h2>
                {ticketsData.tickets.map((t) => (
                  <div key={t.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-4 space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span>{t.ticket_number} • {t.subject} ({t.agency_name})</span>
                      <span className="font-mono uppercase text-[#0F4C3A]">{t.status}</span>
                    </div>
                    <div className="space-y-1 text-[#525866]">
                      {(t.messages || []).map((m: any, i: number) => <p key={i}><strong>{m.senderRole}:</strong> {m.text}</p>)}
                    </div>
                    <div className="flex gap-2 pt-2">
                      <input placeholder="Reply..." value={ticketReply[t.id] || ''} onChange={(e) => setTicketReply({ ...ticketReply, [t.id]: e.target.value })} className="flex-1 rounded border border-[#D7D1C5] px-3 py-1.5" />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/tickets/${t.id}/reply`, { method: 'POST', body: JSON.stringify({ message: ticketReply[t.id], status: 'resolved' }) });
                          setTicketReply({ ...ticketReply, [t.id]: '' });
                          loadAll();
                        }}
                        className="rounded bg-[#0F4C3A] text-white px-3 py-1.5 font-semibold"
                      >
                        Reply &amp; Resolve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">Public Contact Inquiries</h2>
                {ticketsData.inquiries.map((inq) => (
                  <div key={inq.id} className="py-2 border-b border-[#EFECE4]">
                    <p className="font-semibold">{inq.name} ({inq.email}) — {inq.topic}</p>
                    <p className="text-[#525866]">{inq.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ANALYTICS */}
          {tab === 'analytics' && analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">Module Telemetry</h2>
                {analytics.scansByModule.map((m: any) => (
                  <div key={m.module_type} className="flex justify-between py-2 border-b border-[#F2EFE9]">
                    <span className="font-mono">{m.module_type}</span>
                    <span>{m.tool_count} tools • <strong>{m.total_scans}</strong> scans</span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">Top Reseller Agencies</h2>
                {analytics.topResellers.map((r: any) => (
                  <div key={r.id} className="flex justify-between py-2 border-b border-[#F2EFE9]">
                    <span className="font-semibold">{r.agency_name}</span>
                    <span>{r.clients} clients • {r.websites} sites • {r.scans} scans</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CMS */}
          {tab === 'cms' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4 text-xs">
              <h2 className="font-semibold text-base">Platform Banner &amp; FAQ CMS</h2>
              <div>
                <label className="block font-semibold mb-1">Top Announcement Banner</label>
                <input value={cms.announcement} onChange={(e) => setCms({ ...cms, announcement: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold mb-1">FAQ JSON</label>
                <textarea
                  rows={10}
                  value={JSON.stringify(cms.faqs, null, 2)}
                  onChange={(e) => {
                    try {
                      setCms({ ...cms, faqs: JSON.parse(e.target.value) });
                    } catch {
                      // intermediate edit
                    }
                  }}
                  className="w-full rounded border border-[#D7D1C5] px-3 py-2 font-mono text-[11px]"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/admin/cms', { method: 'PUT', body: JSON.stringify(cms) });
                  ok('CMS content updated.');
                }}
                className="rounded-xl bg-[#0F4C3A] text-white px-5 py-2.5 font-semibold"
              >
                Publish CMS Changes
              </button>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="space-y-4 text-xs">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/notifications/broadcast', { method: 'POST', body: JSON.stringify(broadcast) });
                  setBroadcast({ title: '', body: '', resellerId: '' });
                  ok('Notification dispatched.');
                  loadAll();
                }}
                className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-3"
              >
                <h2 className="font-semibold text-sm">Broadcast Notification</h2>
                <input required placeholder="Title" value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                <textarea required rows={2} placeholder="Message" value={broadcast.body} onChange={(e) => setBroadcast({ ...broadcast, body: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
                <button className="rounded-xl bg-[#0F4C3A] text-white px-4 py-2 font-semibold">Send Broadcast</button>
              </form>
              <div className="rounded-2xl border border-[#E5E1D8] bg-white divide-y divide-[#EFECE4]">
                {notifications.map((n) => (
                  <div key={n.id} className="p-3.5">
                    <p className="font-semibold">{n.title} <span className="font-normal text-[#525866]">({n.agency_name || 'All'})</span></p>
                    <p className="text-[#525866]">{n.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3">Time</th>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Metadata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="p-3 font-mono text-[11px]">{l.created_at}</td>
                      <td className="p-3">{l.actor_email || l.actor_role || 'system'}</td>
                      <td className="p-3 font-mono font-semibold">{l.action}</td>
                      <td className="p-3">{l.entity_type}</td>
                      <td className="p-3 font-mono text-[11px] text-[#525866]">{l.metadata}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* PLATFORM SETTINGS */}
          {tab === 'settings' && platformSettings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/admin/platform-settings', { method: 'PUT', body: JSON.stringify(platformSettings) });
                ok('Platform gateway settings saved.');
              }}
              className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4 text-xs max-w-2xl"
            >
              <h2 className="font-semibold text-base">Payment Gateway &amp; Platform Settings</h2>
              <p className="text-[#525866]">
                Razorpay Env Secrets Configured: <strong className="font-mono">{platformSettings.razorpay_configured_in_env ? 'YES' : 'NO (Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in server env)'}</strong>
              </p>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={Boolean(platformSettings.razorpay_enabled)} onChange={(e) => setPlatformSettings({ ...platformSettings, razorpay_enabled: e.target.checked })} />
                Enable Razorpay Gateway
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={Boolean(platformSettings.manual_upi_enabled)} onChange={(e) => setPlatformSettings({ ...platformSettings, manual_upi_enabled: e.target.checked })} />
                Enable Admin-Verified Manual UPI / Bank Transfers
              </label>
              <div>
                <label className="block font-semibold mb-1">Manual UPI ID</label>
                <input value={platformSettings.manual_upi_id || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, manual_upi_id: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Bank Transfer Instructions</label>
                <textarea rows={2} value={platformSettings.manual_bank_details || ''} onChange={(e) => setPlatformSettings({ ...platformSettings, manual_bank_details: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-3 py-2" />
              </div>
              <button className="rounded-xl bg-[#0F4C3A] text-white px-5 py-2.5 font-semibold">Save Platform Settings</button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
