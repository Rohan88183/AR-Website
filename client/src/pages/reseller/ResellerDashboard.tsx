import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Globe,
  QrCode,
  LayoutTemplate,
  Link2,
  ShoppingBag,
  CreditCard,
  FileText,
  Inbox,
  BarChart3,
  Palette,
  UserPlus,
  LifeBuoy,
  Package,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
  Trash2,
  Printer,
  ExternalLink,
  Upload,
} from 'lucide-react';
import { apiFetch, formatDate, formatInr } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { QrPreviewCard } from '../../components/QrPreviewCard';
import { MiniWebsiteBuilder } from './MiniWebsiteBuilder';

type TabKey =
  | 'overview'
  | 'clients'
  | 'builder'
  | 'qr'
  | 'templates'
  | 'domains'
  | 'orders'
  | 'payments'
  | 'invoices'
  | 'leads'
  | 'analytics'
  | 'branding'
  | 'team'
  | 'tickets'
  | 'subscription'
  | 'account';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'clients', label: 'My Clients', icon: Users },
  { key: 'builder', label: 'Mini Website Builder', icon: Globe },
  { key: 'qr', label: 'QR Tools (25 Modules)', icon: QrCode },
  { key: 'templates', label: 'Website Templates', icon: LayoutTemplate },
  { key: 'domains', label: 'Custom Domains', icon: Link2 },
  { key: 'orders', label: 'Orders', icon: ShoppingBag },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'invoices', label: 'Invoices & Receipts', icon: FileText },
  { key: 'leads', label: 'Leads CRM', icon: Inbox },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'branding', label: 'Branding Settings', icon: Palette },
  { key: 'team', label: 'Team Management', icon: UserPlus },
  { key: 'tickets', label: 'Support Tickets', icon: LifeBuoy },
  { key: 'subscription', label: 'Subscription', icon: Package },
  { key: 'account', label: 'Account Settings', icon: Settings },
];

export function ResellerDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [overview, setOverview] = useState<any>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [modulesCatalog, setModulesCatalog] = useState<any[]>([]);
  const [qrTools, setQrTools] = useState<any[]>([]);
  const [selectedQrForEntries, setSelectedQrForEntries] = useState<any>(null);
  const [qrEntries, setQrEntries] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [printInvoice, setPrintInvoice] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [branding, setBranding] = useState<any>(null);
  const [team, setTeam] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [accountSettings, setAccountSettings] = useState<any>(null);
  const [packagesCatalog, setPackagesCatalog] = useState<any[]>([]);
  const [addOnsCatalog, setAddOnsCatalog] = useState<any[]>([]);

  // Inline forms
  const [clientForm, setClientForm] = useState({ businessName: '', contactName: '', email: '', phone: '', category: 'Retail', city: '', sellingPriceInr: '4999', portalPassword: '' });
  const [qrForm, setQrForm] = useState({ title: '', moduleType: 'digital_visiting_card', clientId: '', targetUrl: '', configJson: '' });
  const [editingQrId, setEditingQrId] = useState('');
  const [domainForm, setDomainForm] = useState({ domain: '', scope: 'reseller_brand' });
  const [teamForm, setTeamForm] = useState({ fullName: '', email: '', mobile: '', password: '', roleTitle: 'Account Manager' });
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'technical', priority: 'normal', message: '' });

  // Checkout state
  const [checkoutOrder, setCheckoutOrder] = useState<any>(null);
  const [manualRef, setManualRef] = useState('');
  const [couponCode, setCouponCode] = useState('');

  const loadAll = async () => {
    try {
      const [ov, cl, tpl, mod, qrs, dom, ord, pay, inv, lds, ana, br, tm, tkt, acc, pkgRes] = await Promise.all([
        apiFetch('/api/reseller/overview'),
        apiFetch<{ clients: any[] }>('/api/reseller/clients'),
        apiFetch<{ templates: any[] }>('/api/public/templates'),
        apiFetch<{ modules: any[] }>('/api/public/modules'),
        apiFetch<{ qrCodes: any[] }>('/api/reseller/qr-tools'),
        apiFetch<{ domains: any[] }>('/api/reseller/domains'),
        apiFetch<{ orders: any[] }>('/api/reseller/orders'),
        apiFetch<{ payments: any[] }>('/api/reseller/payments'),
        apiFetch<{ invoices: any[] }>('/api/reseller/invoices'),
        apiFetch<{ leads: any[] }>('/api/reseller/leads'),
        apiFetch('/api/reseller/analytics'),
        apiFetch<{ branding: any }>('/api/reseller/branding'),
        apiFetch<{ members: any[] }>('/api/reseller/team'),
        apiFetch<{ tickets: any[] }>('/api/reseller/tickets'),
        apiFetch('/api/reseller/account-settings'),
        apiFetch<{ packages: any[]; addOns: any[] }>('/api/public/packages'),
      ]);
      setOverview(ov);
      setClients(cl.clients);
      setTemplates(tpl.templates);
      setModulesCatalog(mod.modules);
      setQrTools(qrs.qrCodes);
      setDomains(dom.domains);
      setOrders(ord.orders);
      setPayments(pay.payments);
      setInvoices(inv.invoices);
      setLeads(lds.leads);
      setAnalytics(ana);
      setBranding(br.branding);
      setTeam(tm.members);
      setTickets(tkt.tickets);
      setAccountSettings(acc);
      setPackagesCatalog(pkgRes.packages);
      setAddOnsCatalog(pkgRes.addOns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace');
    }
  };

  useEffect(() => {
    if (!user) return;
    if (user.role === 'super_admin') {
      navigate('/admin');
      return;
    }
    if (user.role === 'end_client') {
      navigate('/client');
      return;
    }
    loadAll();
  }, [user]);

  const notify = (msg: string) => {
    setError('');
    setMessage(msg);
    setTimeout(() => setMessage(''), 4000);
  };

  const fail = (err: unknown) => {
    setMessage('');
    setError(err instanceof Error ? err.message : 'Operation failed');
  };

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/reseller/clients', { method: 'POST', body: JSON.stringify(clientForm) });
      setClientForm({ businessName: '', contactName: '', email: '', phone: '', category: 'Retail', city: '', sellingPriceInr: '4999', portalPassword: '' });
      notify('Client account added.');
      loadAll();
    } catch (err) {
      fail(err);
    }
  };

  const handleSaveQr = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let parsedConfig = undefined;
      if (qrForm.configJson.trim()) {
        parsedConfig = JSON.parse(qrForm.configJson);
      }
      if (editingQrId) {
        await apiFetch(`/api/reseller/qr-tools/${editingQrId}`, {
          method: 'PUT',
          body: JSON.stringify({ title: qrForm.title, clientId: qrForm.clientId || null, targetUrl: qrForm.targetUrl || undefined, config: parsedConfig }),
        });
        notify('QR module updated (existing printed QR codes remain active).');
      } else {
        await apiFetch('/api/reseller/qr-tools', {
          method: 'POST',
          body: JSON.stringify({ title: qrForm.title, moduleType: qrForm.moduleType, clientId: qrForm.clientId || null, targetUrl: qrForm.targetUrl || undefined, config: parsedConfig }),
        });
        notify('Dynamic QR tool provisioned.');
      }
      setEditingQrId('');
      setQrForm({ title: '', moduleType: 'digital_visiting_card', clientId: '', targetUrl: '', configJson: '' });
      loadAll();
    } catch (err) {
      fail(err);
    }
  };

  const inspectQrEntries = async (qr: any) => {
    setSelectedQrForEntries(qr);
    const res = await apiFetch<{ entries: any[] }>(`/api/reseller/qr-tools/${qr.id}/entries`);
    setQrEntries(res.entries);
  };

  const updateEntryStatus = async (entryId: string, status: string) => {
    await apiFetch(`/api/reseller/module-entries/${entryId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (selectedQrForEntries) inspectQrEntries(selectedQrForEntries);
    notify(`Entry marked as ${status}.`);
  };

  const startOrder = async (orderScope: string, opts: { packageId?: string; addOnId?: string; gateway: string }) => {
    try {
      const res = await apiFetch('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ orderScope, ...opts, couponCode: couponCode || undefined }),
      });
      setCheckoutOrder(res);
      notify('Order initialized. Complete payment verification below.');
      loadAll();
    } catch (err) {
      fail(err);
    }
  };

  const submitManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutOrder) return;
    try {
      await apiFetch('/api/payments/manual-submit', {
        method: 'POST',
        body: JSON.stringify({ paymentId: checkoutOrder.paymentId, manualReference: manualRef }),
      });
      setManualRef('');
      setCheckoutOrder(null);
      notify('Payment reference submitted for Super Admin verification.');
      loadAll();
    } catch (err) {
      fail(err);
    }
  };

  const resellerAcct = overview?.reseller;
  const entitlements = overview?.entitlements;
  const metrics = overview?.metrics;

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] text-[#111315]">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0E1113] text-[#FAF9F6] flex flex-col border-r border-[#23282E] transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4 border-b border-[#23282E] flex items-center justify-between">
          <div className="min-w-0">
            <p className="font-bold text-sm truncate">{resellerAcct?.agency_name || 'Agency Workspace'}</p>
            <p className="text-[11px] font-mono text-[#6EE7B7] truncate">/{resellerAcct?.slug || '...'}</p>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-[#9CA3AF]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  active ? 'bg-[#0F4C3A] text-white' : 'text-[#D1D5DB] hover:bg-[#161B1F]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#23282E] space-y-2 text-xs">
          {resellerAcct?.slug && (
            <Link to={`/r/${resellerAcct.slug}`} target="_blank" className="flex items-center justify-between rounded-lg bg-[#161B1F] px-3 py-2 text-[#6EE7B7] hover:bg-[#1E2429]">
              <span>View Branded Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#161B1F]"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E5E1D8] px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-[#E5E1D8]">
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-bold text-sm sm:text-base">{NAV_ITEMS.find((n) => n.key === tab)?.label}</h1>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className={`px-2.5 py-1 rounded-full font-mono uppercase text-[11px] ${resellerAcct?.status === 'active' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
              {resellerAcct?.status || 'loading'}
            </span>
            <span className="hidden sm:inline text-[#525866]">{entitlements?.subscription?.package_name || 'No Active Package'}</span>
          </div>
        </header>

        <main className="p-4 sm:p-6 space-y-5 max-w-7xl w-full mx-auto">
          {resellerAcct?.status === 'pending_verification' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              Your agency registration is awaiting Super Admin verification or package payment confirmation. Purchase or verify a package under <strong>Subscription</strong> to unlock client provisioning.
            </div>
          )}
          {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">{message}</div>}
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}

          {/* 1. OVERVIEW */}
          {tab === 'overview' && metrics && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  ['Total Clients', `${metrics.totalClients} / ${entitlements?.limits?.client_accounts ?? 0}`],
                  ['Active Mini Websites', `${metrics.activeMiniWebsites} (${metrics.totalMiniWebsites} total)`],
                  ['Published QR Tools', `${metrics.publishedQrCodes} / ${entitlements?.limits?.qr_business_tools ?? 0}`],
                  ['Total QR Scans', metrics.totalQrScans],
                  ['Total Leads Captured', metrics.totalLeads],
                  ['Client Billing Book', formatInr(metrics.estimatedClientRevenueInr)],
                  ['Pending Client Payments', formatInr(metrics.pendingClientPaymentsInr)],
                  ['Package Expiry', formatDate(metrics.packageExpiry)],
                ].map(([lbl, val]) => (
                  <div key={String(lbl)} className="rounded-2xl border border-[#E5E1D8] bg-white p-4">
                    <p className="text-[11px] font-mono uppercase text-[#525866]">{lbl}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{val}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                  <h2 className="font-semibold text-sm mb-3">Quota Utilization</h2>
                  <div className="space-y-3 text-xs">
                    {[
                      ['Client Accounts', entitlements.usage.clients, entitlements.limits.client_accounts],
                      ['Mini Websites', entitlements.usage.websites, entitlements.limits.mini_websites],
                      ['QR Business Tools', entitlements.usage.qrCodes, entitlements.limits.qr_business_tools],
                      ['Team Seats', entitlements.usage.teamMembers, entitlements.limits.team_members],
                    ].map(([label, used, max]) => {
                      const pct = max > 0 ? Math.min(100, Math.round((Number(used) / Number(max)) * 100)) : 0;
                      return (
                        <div key={String(label)}>
                          <div className="flex justify-between mb-1">
                            <span className="font-medium">{label}</span>
                            <span className="font-mono tabular-nums">{used} / {max}</span>
                          </div>
                          <div className="h-2 rounded-full bg-[#F2EFE9] overflow-hidden">
                            <div style={{ width: `${pct}%` }} className="h-full bg-[#0F4C3A]" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                  <h2 className="font-semibold text-sm mb-3">Recent Workspace Activity</h2>
                  <div className="space-y-2 text-xs">
                    {(overview?.recentActivity || []).map((a: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-1.5 border-b border-[#F2EFE9]">
                        <span className="font-mono text-[#111315]">{a.action}</span>
                        <span className="text-[#525866]">{formatDate(a.created_at)}</span>
                      </div>
                    ))}
                    {(!overview?.recentActivity || overview.recentActivity.length === 0) && (
                      <p className="text-[#525866]">No activity logged yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. MY CLIENTS */}
          {tab === 'clients' && (
            <div className="space-y-6">
              <form onSubmit={handleAddClient} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-3">
                <h2 className="font-semibold text-sm">Add New Client Business (with optional Client Portal login)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <input required placeholder="Business Name *" value={clientForm.businessName} onChange={(e) => setClientForm({ ...clientForm, businessName: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input required placeholder="Contact Person *" value={clientForm.contactName} onChange={(e) => setClientForm({ ...clientForm, contactName: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input required type="email" placeholder="Client Email *" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input required placeholder="Phone *" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input placeholder="Category (e.g. Clinic)" value={clientForm.category} onChange={(e) => setClientForm({ ...clientForm, category: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input placeholder="City" value={clientForm.city} onChange={(e) => setClientForm({ ...clientForm, city: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input type="number" placeholder="Your Selling Price (₹)" value={clientForm.sellingPriceInr} onChange={(e) => setClientForm({ ...clientForm, sellingPriceInr: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <input type="password" placeholder="Client Portal Password (opt, min 6)" value={clientForm.portalPassword} onChange={(e) => setClientForm({ ...clientForm, portalPassword: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <button className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C3A] px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="w-3.5 h-3.5" /> Create Client Account
                </button>
              </form>

              <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                    <tr>
                      <th className="p-3.5">Business</th>
                      <th className="p-3.5">Contact</th>
                      <th className="p-3.5">Assets</th>
                      <th className="p-3.5">Your Price</th>
                      <th className="p-3.5">Billing</th>
                      <th className="p-3.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {clients.map((c) => (
                      <tr key={c.id}>
                        <td className="p-3.5 font-semibold">{c.business_name}<span className="block font-normal text-[#525866]">{c.category} • {c.city || '—'}</span></td>
                        <td className="p-3.5">{c.contact_name}<span className="block text-[#525866]">{c.email} • {c.phone}</span></td>
                        <td className="p-3.5 font-mono">{c.website_count} sites • {c.qr_count} QRs • {c.lead_count} leads</td>
                        <td className="p-3.5 font-bold tabular-nums">{formatInr(c.selling_price_inr)}</td>
                        <td className="p-3.5">
                          <select
                            value={c.billing_status}
                            onChange={async (e) => {
                              await apiFetch(`/api/reseller/clients/${c.id}`, { method: 'PUT', body: JSON.stringify({ billingStatus: e.target.value }) });
                              loadAll();
                            }}
                            className="rounded border border-[#D7D1C5] px-2 py-1 text-xs bg-white"
                          >
                            <option value="active">Active</option>
                            <option value="pending_payment">Pending Payment</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </td>
                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/reseller/clients/${c.id}`, { method: 'DELETE' });
                              notify('Client removed.');
                              loadAll();
                            }}
                            className="text-red-600 hover:underline inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. MINI WEBSITE BUILDER */}
          {tab === 'builder' && (
            <MiniWebsiteBuilder clients={clients} templates={templates} onCreatedOrUpdated={loadAll} />
          )}

          {/* 4. QR TOOLS (ALL 25 MODULES) */}
          {tab === 'qr' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveQr} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-sm">{editingQrId ? 'Edit Dynamic QR Configuration' : 'Provision New Dynamic QR Module'}</h2>
                  {editingQrId && (
                    <button type="button" onClick={() => { setEditingQrId(''); setQrForm({ title: '', moduleType: 'digital_visiting_card', clientId: '', targetUrl: '', configJson: '' }); }} className="text-xs text-[#525866] underline">
                      Cancel Edit
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <input required placeholder="QR Title *" value={qrForm.title} onChange={(e) => setQrForm({ ...qrForm, title: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  <select
                    disabled={Boolean(editingQrId)}
                    value={qrForm.moduleType}
                    onChange={(e) => {
                      const mod = modulesCatalog.find((m) => m.key === e.target.value);
                      setQrForm({
                        ...qrForm,
                        moduleType: e.target.value,
                        configJson: mod ? JSON.stringify(mod.default_config, null, 2) : '',
                      });
                    }}
                    className="rounded-lg border border-[#D7D1C5] px-3 py-2 bg-white"
                  >
                    {modulesCatalog.map((m) => (
                      <option key={m.key} value={m.key}>#{m.number} {m.name}</option>
                    ))}
                  </select>
                  <select value={qrForm.clientId} onChange={(e) => setQrForm({ ...qrForm, clientId: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2 bg-white">
                    <option value="">Agency-Owned (No specific client)</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
                  </select>
                  <input placeholder="Custom Redirect URL (optional)" value={qrForm.targetUrl} onChange={(e) => setQrForm({ ...qrForm, targetUrl: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#525866] mb-1">Module Configuration (JSON — pre-filled from selected module template)</label>
                  <textarea rows={4} value={qrForm.configJson} onChange={(e) => setQrForm({ ...qrForm, configJson: e.target.value })} placeholder="Leave blank to use module defaults or paste custom JSON configuration" className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono text-[11px]" />
                </div>
                <button className="rounded-xl bg-[#0F4C3A] px-5 py-2 text-xs font-semibold text-white">
                  {editingQrId ? 'Update Dynamic QR' : 'Generate Dynamic QR'}
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {qrTools.map((qr) => (
                  <div key={qr.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-[#0F4C3A]">{qr.module_type.replace(/_/g, ' ')}</span>
                        <h3 className="font-semibold text-sm">{qr.title}</h3>
                        <p className="text-[11px] text-[#525866]">{qr.client_business_name || 'Agency Asset'} • {qr.scan_count} scans</p>
                      </div>
                    </div>
                    <QrPreviewCard shortCode={qr.short_code} size={130} />
                    <div className="flex flex-wrap gap-2 text-xs pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQrId(qr.id);
                          setQrForm({
                            title: qr.title,
                            moduleType: qr.module_type,
                            clientId: qr.client_id || '',
                            targetUrl: qr.target_url || '',
                            configJson: JSON.stringify(qr.config, null, 2),
                          });
                        }}
                        className="rounded-lg border border-[#D7D1C5] px-2.5 py-1 font-medium hover:bg-[#FAF9F6]"
                      >
                        Edit Config
                      </button>
                      <button
                        type="button"
                        onClick={() => inspectQrEntries(qr)}
                        className="rounded-lg border border-[#0F4C3A] text-[#0F4C3A] px-2.5 py-1 font-medium hover:bg-emerald-50"
                      >
                        Live Entries
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/reseller/qr-tools/${qr.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                        className="rounded-lg text-red-600 px-2 py-1 hover:bg-red-50 ml-auto"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedQrForEntries && (
                <div className="rounded-2xl border border-[#0F4C3A] bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm">Live Submissions &amp; Queue/Approval Desk — {selectedQrForEntries.title}</h3>
                    <button type="button" onClick={() => setSelectedQrForEntries(null)} className="text-xs underline">Close</button>
                  </div>
                  {qrEntries.length === 0 ? (
                    <p className="text-xs text-[#525866]">No submissions yet for this QR module.</p>
                  ) : (
                    <div className="space-y-2">
                      {qrEntries.map((ent) => (
                        <div key={ent.id} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="font-mono font-bold mr-2">{ent.reference_code}</span>
                            <span className="uppercase text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[#E5E1D8]">{ent.status}</span>
                            <p className="text-[#525866] mt-1 font-mono text-[11px]">{JSON.stringify(ent.payload)}</p>
                          </div>
                          <div className="flex gap-1.5">
                            {['approved', 'serving', 'completed', 'resolved', 'rejected'].map((st) => (
                              <button key={st} type="button" onClick={() => updateEntryStatus(ent.id, st)} className="rounded border border-[#D7D1C5] bg-white px-2 py-1 capitalize hover:bg-[#0F4C3A] hover:text-white">
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5. WEBSITE TEMPLATES */}
          {tab === 'templates' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((t) => (
                <div key={t.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-5 flex flex-col justify-between">
                  <div>
                    <span className="text-[11px] font-mono uppercase text-[#0F4C3A]">{t.category}</span>
                    <h3 className="font-bold text-base mt-1">{t.name}</h3>
                    <p className="text-xs text-[#525866] mt-2 leading-relaxed">{t.description}</p>
                  </div>
                  <button type="button" onClick={() => setTab('builder')} className="mt-4 rounded-xl bg-[#0F4C3A] text-white py-2 text-xs font-semibold">
                    Launch in Mini Website Builder
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 6. CUSTOM DOMAINS */}
          {tab === 'domains' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/api/reseller/domains', { method: 'POST', body: JSON.stringify(domainForm) });
                    setDomainForm({ domain: '', scope: 'reseller_brand' });
                    notify('Custom domain added. Configure the DNS CNAME/TXT record shown below.');
                    loadAll();
                  } catch (err) {
                    fail(err);
                  }
                }}
                className="rounded-2xl border border-[#E5E1D8] bg-white p-5 flex flex-wrap gap-3 items-end text-xs"
              >
                <div className="flex-1 min-w-[220px]">
                  <label className="block font-semibold mb-1">Domain Name</label>
                  <input required placeholder="portal.youragency.com" value={domainForm.domain} onChange={(e) => setDomainForm({ ...domainForm, domain: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Scope</label>
                  <select value={domainForm.scope} onChange={(e) => setDomainForm({ ...domainForm, scope: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2 bg-white">
                    <option value="reseller_brand">Reseller Agency Brand</option>
                    <option value="client_site">Client Mini Website</option>
                  </select>
                </div>
                <button className="rounded-xl bg-[#0F4C3A] px-5 py-2.5 font-semibold text-white">Add Custom Domain</button>
              </form>

              <div className="rounded-2xl border border-[#E5E1D8] bg-white divide-y divide-[#EFECE4]">
                {domains.map((d) => (
                  <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-mono font-bold text-sm">{d.domain}</p>
                      <p className="text-[#525866] mt-1">
                        CNAME Target: <code className="bg-[#FAF9F6] px-1.5 py-0.5 rounded">{d.dns_target}</code> • TXT: <code className="bg-[#FAF9F6] px-1.5 py-0.5 rounded">{d.verification_token}</code>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`px-2.5 py-1 rounded-full font-mono uppercase ${d.verification_status === 'verified' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                        {d.verification_status}
                      </span>
                      <button type="button" onClick={async () => { await apiFetch(`/api/reseller/domains/${d.id}`, { method: 'DELETE' }); loadAll(); }} className="text-red-600 underline">Remove</button>
                    </div>
                  </div>
                ))}
                {domains.length === 0 && <p className="p-5 text-xs text-[#525866]">No custom domains configured yet.</p>}
              </div>
            </div>
          )}

          {/* 7. ORDERS */}
          {tab === 'orders' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Order #</th>
                    <th className="p-3.5">Description</th>
                    <th className="p-3.5">Total</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3.5 font-mono font-semibold">{o.order_number}</td>
                      <td className="p-3.5">{o.notes || o.package_name || o.addon_name}</td>
                      <td className="p-3.5 font-bold tabular-nums">{formatInr(o.total_inr)}</td>
                      <td className="p-3.5 uppercase font-mono">{o.status}</td>
                      <td className="p-3.5 text-[#525866]">{formatDate(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 8. PAYMENTS */}
          {tab === 'payments' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Order #</th>
                    <th className="p-3.5">Gateway</th>
                    <th className="p-3.5">Reference</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3.5 font-mono">{p.order_number}</td>
                      <td className="p-3.5 uppercase">{p.gateway}</td>
                      <td className="p-3.5 font-mono">{p.gateway_payment_id || p.manual_reference || p.gateway_order_id || '—'}</td>
                      <td className="p-3.5 font-bold tabular-nums">{formatInr(p.amount_inr)}</td>
                      <td className="p-3.5 font-mono uppercase">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 9. INVOICES & PAYMENT RECEIPTS */}
          {tab === 'invoices' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                    <tr>
                      <th className="p-3.5">Document #</th>
                      <th className="p-3.5">Type</th>
                      <th className="p-3.5">Total</th>
                      <th className="p-3.5">Issued</th>
                      <th className="p-3.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="p-3.5 font-mono font-semibold">{inv.invoice_number}</td>
                        <td className="p-3.5 uppercase font-mono">{inv.document_type.replace('_', ' ')}</td>
                        <td className="p-3.5 font-bold tabular-nums">{formatInr(inv.total_inr)}</td>
                        <td className="p-3.5 text-[#525866]">{formatDate(inv.issued_at)}</td>
                        <td className="p-3.5">
                          <button type="button" onClick={() => setPrintInvoice(inv)} className="inline-flex items-center gap-1 text-[#0F4C3A] font-semibold hover:underline">
                            <Printer className="w-3.5 h-3.5" /> View / Print
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {printInvoice && (
                <div className="rounded-2xl border border-[#111315] bg-white p-8 space-y-4">
                  <div className="flex justify-between items-start border-b border-[#E5E1D8] pb-4">
                    <div>
                      <p className="font-mono text-xs uppercase text-[#0F4C3A]">{printInvoice.document_type === 'tax_invoice' ? 'GST Tax Invoice' : 'Payment Receipt (Non-GST)'}</p>
                      <h3 className="text-xl font-bold mt-1">{printInvoice.invoice_number}</h3>
                      <p className="text-xs text-[#525866]">Issued: {formatDate(printInvoice.issued_at)}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-bold">{printInvoice.issuer_name}</p>
                      {printInvoice.issuer_gstin && <p className="font-mono">GSTIN: {printInvoice.issuer_gstin}</p>}
                      <p>{printInvoice.issuer_state}</p>
                    </div>
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold">Billed To: {printInvoice.buyer_name}</p>
                    <p className="text-[#525866]">{printInvoice.buyer_address}</p>
                    {printInvoice.buyer_gstin && <p className="font-mono">Buyer GSTIN: {printInvoice.buyer_gstin}</p>}
                  </div>
                  <table className="w-full text-xs border-y border-[#E5E1D8]">
                    <thead>
                      <tr className="bg-[#FAF9F6]">
                        <th className="py-2 text-left">Description</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(printInvoice.items || []).map((it: any) => (
                        <tr key={it.id}>
                          <td className="py-2">{it.description}</td>
                          <td className="py-2 text-right font-bold tabular-nums">{formatInr(it.line_total_inr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="text-right text-xs space-y-1">
                    {printInvoice.cgst_inr > 0 && <p>CGST: {formatInr(printInvoice.cgst_inr)} | SGST: {formatInr(printInvoice.sgst_inr)}</p>}
                    {printInvoice.igst_inr > 0 && <p>IGST: {formatInr(printInvoice.igst_inr)}</p>}
                    <p className="text-base font-bold">Total: {formatInr(printInvoice.total_inr)}</p>
                  </div>
                  <div className="flex gap-2 no-print">
                    <button type="button" onClick={() => window.print()} className="rounded-lg bg-[#0F4C3A] text-white px-4 py-2 text-xs font-semibold">Print / Save PDF</button>
                    <button type="button" onClick={() => setPrintInvoice(null)} className="rounded-lg border border-[#D7D1C5] px-4 py-2 text-xs">Close</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 10. LEADS CRM */}
          {tab === 'leads' && (
            <div className="rounded-2xl border border-[#E5E1D8] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <tr>
                    <th className="p-3.5">Lead</th>
                    <th className="p-3.5">Source</th>
                    <th className="p-3.5">Message</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {leads.map((l) => (
                    <tr key={l.id}>
                      <td className="p-3.5 font-semibold">{l.name}<span className="block font-normal text-[#525866]">{l.phone} • {l.email}</span></td>
                      <td className="p-3.5 font-mono">{l.website_name || l.qr_title || l.source}</td>
                      <td className="p-3.5 max-w-xs text-[#525866]">{l.message}</td>
                      <td className="p-3.5">
                        <select
                          value={l.status}
                          onChange={async (e) => {
                            await apiFetch(`/api/reseller/leads/${l.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                            loadAll();
                          }}
                          className="rounded border border-[#D7D1C5] px-2 py-1 bg-white"
                        >
                          {['new', 'contacted', 'qualified', 'converted', 'archived'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 11. ANALYTICS */}
          {tab === 'analytics' && analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">Top QR Tools by Scans</h2>
                <div className="space-y-2 text-xs">
                  {analytics.topQr.map((q: any) => (
                    <div key={q.id} className="flex justify-between py-2 border-b border-[#F2EFE9]">
                      <span>{q.title} <span className="font-mono text-[#525866]">(/q/{q.short_code})</span></span>
                      <span className="font-bold tabular-nums">{q.scan_count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5">
                <h2 className="font-semibold text-sm mb-3">Top Mini Websites by Visits</h2>
                <div className="space-y-2 text-xs">
                  {analytics.topSites.map((s: any) => (
                    <div key={s.id} className="flex justify-between py-2 border-b border-[#F2EFE9]">
                      <span>{s.business_name} <span className="text-[#525866]">({s.status})</span></span>
                      <span className="font-bold tabular-nums">{s.visit_count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 12. BRANDING SETTINGS */}
          {tab === 'branding' && branding && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/api/reseller/branding', { method: 'PUT', body: JSON.stringify(branding) });
                  notify('White-label branding & agency website saved.');
                  loadAll();
                } catch (err) {
                  fail(err);
                }
              }}
              className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
                <h2 className="font-semibold text-base">White-Label &amp; Agency Website Configuration</h2>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={Boolean(branding.white_label_enabled)} onChange={(e) => setBranding({ ...branding, white_label_enabled: e.target.checked })} />
                  Enable White-Label Mode
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Agency Name</label>
                  <input value={branding.agency_name || ''} onChange={(e) => setBranding({ ...branding, agency_name: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Subdomain</label>
                  <input value={branding.subdomain || ''} onChange={(e) => setBranding({ ...branding, subdomain: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Agency Logo Upload</label>
                  <label className="inline-flex items-center gap-2 rounded-lg border border-[#D7D1C5] px-3 py-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Upload Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const fd = new FormData();
                        fd.append('file', f);
                        const up = await apiFetch<{ url: string }>('/api/reseller/upload', { method: 'POST', body: fd });
                        setBranding({ ...branding, logo_url: up.url });
                      }}
                    />
                  </label>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Brand Primary Color</label>
                  <input type="color" value={branding.brand_primary_color || '#0F4C3A'} onChange={(e) => setBranding({ ...branding, brand_primary_color: e.target.value })} className="w-full h-9 rounded border border-[#D7D1C5]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Brand Accent Color</label>
                  <input type="color" value={branding.brand_accent_color || '#B45309'} onChange={(e) => setBranding({ ...branding, brand_accent_color: e.target.value })} className="w-full h-9 rounded border border-[#D7D1C5]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Support Email</label>
                  <input value={branding.support_email || ''} onChange={(e) => setBranding({ ...branding, support_email: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Support Phone</label>
                  <input value={branding.support_phone || ''} onChange={(e) => setBranding({ ...branding, support_phone: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Login Screen Title</label>
                  <input value={branding.login_banner_title || ''} onChange={(e) => setBranding({ ...branding, login_banner_title: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Footer Attribution</label>
                  <input value={branding.footer_text || ''} onChange={(e) => setBranding({ ...branding, footer_text: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Agency Storefront Headline</label>
                <input
                  value={branding.agency_site_config?.headline || ''}
                  onChange={(e) => setBranding({ ...branding, agency_site_config: { ...(branding.agency_site_config || {}), headline: e.target.value } })}
                  className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2"
                />
              </div>
              <button className="rounded-xl bg-[#0F4C3A] px-5 py-2.5 font-semibold text-white">Save Branding Settings</button>
            </form>
          )}

          {/* 13. TEAM MANAGEMENT */}
          {tab === 'team' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/api/reseller/team', { method: 'POST', body: JSON.stringify(teamForm) });
                    setTeamForm({ fullName: '', email: '', mobile: '', password: '', roleTitle: 'Account Manager' });
                    notify('Team member added.');
                    loadAll();
                  } catch (err) {
                    fail(err);
                  }
                }}
                className="rounded-2xl border border-[#E5E1D8] bg-white p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
              >
                <input required placeholder="Full Name" value={teamForm.fullName} onChange={(e) => setTeamForm({ ...teamForm, fullName: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                <input required type="email" placeholder="Email" value={teamForm.email} onChange={(e) => setTeamForm({ ...teamForm, email: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                <input required type="password" minLength={8} placeholder="Password (8+ chars)" value={teamForm.password} onChange={(e) => setTeamForm({ ...teamForm, password: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                <input placeholder="Role Title" value={teamForm.roleTitle} onChange={(e) => setTeamForm({ ...teamForm, roleTitle: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2" />
                <button className="rounded-xl bg-[#0F4C3A] py-2.5 px-4 font-semibold text-white">Invite Seat</button>
              </form>
              <div className="rounded-2xl border border-[#E5E1D8] bg-white divide-y divide-[#EFECE4]">
                {team.map((m) => (
                  <div key={m.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">{m.full_name} ({m.role_title})</p>
                      <p className="text-[#525866]">{m.email}</p>
                    </div>
                    <button type="button" onClick={async () => { await apiFetch(`/api/reseller/team/${m.id}`, { method: 'DELETE' }); loadAll(); }} className="text-red-600 underline">Remove</button>
                  </div>
                ))}
                {team.length === 0 && <p className="p-5 text-xs text-[#525866]">Only agency owner seat currently active.</p>}
              </div>
            </div>
          )}

          {/* 14. SUPPORT TICKETS */}
          {tab === 'tickets' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/reseller/tickets', { method: 'POST', body: JSON.stringify(ticketForm) });
                  setTicketForm({ subject: '', category: 'technical', priority: 'normal', message: '' });
                  notify('Support ticket opened.');
                  loadAll();
                }}
                className="rounded-2xl border border-[#E5E1D8] bg-white p-5 space-y-3 text-xs"
              >
                <h2 className="font-semibold text-sm">Open Support Ticket</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input required placeholder="Subject" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2 sm:col-span-2" />
                  <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })} className="rounded-lg border border-[#D7D1C5] px-3 py-2 bg-white">
                    <option value="normal">Normal Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <textarea required rows={3} placeholder="Describe your issue" value={ticketForm.message} onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                <button className="rounded-xl bg-[#0F4C3A] px-5 py-2 font-semibold text-white">Submit Ticket</button>
              </form>
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded-2xl border border-[#E5E1D8] bg-white p-4 text-xs space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span>{t.ticket_number} — {t.subject}</span>
                      <span className="font-mono uppercase text-[#0F4C3A]">{t.status}</span>
                    </div>
                    <div className="space-y-1 text-[#525866]">
                      {(t.messages || []).map((m: any, idx: number) => (
                        <p key={idx}><strong className="uppercase">{m.senderRole}:</strong> {m.text}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 15. SUBSCRIPTION & ADD-ONS */}
          {tab === 'subscription' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-mono uppercase text-[#0F4C3A]">Active Plan</p>
                  <p className="text-lg font-bold mt-0.5">{entitlements?.subscription?.package_name || 'No Active Package'}</p>
                  {entitlements?.subscription && (
                    <p className="text-[#525866] mt-0.5">Expires {formatDate(entitlements.subscription.expires_at)} • Renewal {formatInr(entitlements.subscription.renewal_price_inr)}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input placeholder="Coupon (e.g. PARTNER10)" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono uppercase" />
                </div>
              </div>

              {checkoutOrder && (
                <div className="rounded-2xl border-2 border-[#0F4C3A] bg-white p-6 space-y-3 text-xs">
                  <h3 className="font-bold text-sm">Complete Payment Verification — {checkoutOrder.orderNumber}</h3>
                  <p>Amount Due: <strong className="text-base tabular-nums">{formatInr(checkoutOrder.taxBreakdown?.totalInr)}</strong> ({checkoutOrder.taxBreakdown?.gstEnabled ? 'Incl. GST' : 'Non-GST Payment Receipt'})</p>
                  {checkoutOrder.notice && <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">{checkoutOrder.notice}</p>}
                  {checkoutOrder.manualInstructions && (
                    <div className="rounded-lg bg-[#FAF9F6] border border-[#E5E1D8] p-3 font-mono text-[11px]">
                      <p>UPI ID: {checkoutOrder.manualInstructions.upiId}</p>
                      <p>{checkoutOrder.manualInstructions.bankDetails}</p>
                    </div>
                  )}
                  <form onSubmit={submitManualPayment} className="flex flex-wrap gap-2 pt-2">
                    <input required placeholder="Enter UPI UTR / Bank Reference #" value={manualRef} onChange={(e) => setManualRef(e.target.value)} className="flex-1 min-w-[220px] rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono" />
                    <button className="rounded-xl bg-[#0F4C3A] px-4 py-2 font-semibold text-white">Submit Reference for Admin Verification</button>
                  </form>
                </div>
              )}

              <div>
                <h3 className="font-semibold text-sm mb-3">Purchase or Upgrade Partner Package</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  {packagesCatalog.map((p) => (
                    <div key={p.id} className="rounded-xl border border-[#E5E1D8] bg-white p-4 flex flex-col justify-between text-xs">
                      <div>
                        <p className="font-mono font-bold text-[#0F4C3A]">{p.name}</p>
                        <p className="text-lg font-bold mt-1 tabular-nums">{formatInr(p.price_inr)}</p>
                        <p className="text-[#525866] mt-1">Renewal {formatInr(p.renewal_price_inr)}/yr</p>
                      </div>
                      <div className="mt-4 space-y-1.5">
                        <button type="button" onClick={() => startOrder('reseller_package', { packageId: p.id, gateway: 'razorpay' })} className="w-full rounded-lg bg-[#0F4C3A] text-white py-2 font-semibold">
                          Pay via Razorpay
                        </button>
                        <button type="button" onClick={() => startOrder('reseller_package', { packageId: p.id, gateway: 'manual_upi' })} className="w-full rounded-lg border border-[#D7D1C5] py-2 font-semibold">
                          Pay via UPI / Bank
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-sm mb-3">Quota Add-Ons</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {addOnsCatalog.map((a) => (
                    <div key={a.id} className="rounded-xl border border-[#E5E1D8] bg-white p-4 flex flex-col justify-between text-xs">
                      <div>
                        <p className="font-semibold text-sm">{a.name}</p>
                        <p className="text-[#525866] mt-1">{a.description}</p>
                        <p className="text-base font-bold mt-2 tabular-nums">{formatInr(a.price_inr)}</p>
                      </div>
                      <button type="button" onClick={() => startOrder('reseller_addon', { addOnId: a.id, gateway: 'manual_upi' })} className="mt-3 rounded-lg border border-[#0F4C3A] text-[#0F4C3A] py-2 font-semibold">
                        Order Add-On
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 16. ACCOUNT SETTINGS */}
          {tab === 'account' && accountSettings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/api/reseller/account-settings', {
                    method: 'PUT',
                    body: JSON.stringify({
                      fullName: accountSettings.profile?.full_name,
                      mobile: accountSettings.profile?.mobile,
                      address: accountSettings.profile?.address,
                      city: accountSettings.profile?.city,
                      state: accountSettings.profile?.state,
                      pinCode: accountSettings.profile?.pin_code,
                      gstin: accountSettings.business?.gstin || '',
                    }),
                  });
                  notify('Account & tax profile updated.');
                  loadAll();
                } catch (err) {
                  fail(err);
                }
              }}
              className="rounded-2xl border border-[#E5E1D8] bg-white p-6 space-y-4 text-xs max-w-3xl"
            >
              <h2 className="font-semibold text-base">Account &amp; Tax Settings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Full Name</label>
                  <input value={accountSettings.profile?.full_name || ''} onChange={(e) => setAccountSettings({ ...accountSettings, profile: { ...accountSettings.profile, full_name: e.target.value } })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Mobile</label>
                  <input value={accountSettings.profile?.mobile || ''} onChange={(e) => setAccountSettings({ ...accountSettings, profile: { ...accountSettings.profile, mobile: e.target.value } })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">State</label>
                  <input value={accountSettings.profile?.state || ''} onChange={(e) => setAccountSettings({ ...accountSettings, profile: { ...accountSettings.profile, state: e.target.value } })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">GSTIN (Optional)</label>
                  <input value={accountSettings.business?.gstin || ''} onChange={(e) => setAccountSettings({ ...accountSettings, business: { ...accountSettings.business, gstin: e.target.value.toUpperCase() } })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono uppercase" />
                </div>
              </div>
              <button className="rounded-xl bg-[#0F4C3A] px-5 py-2.5 font-semibold text-white">Save Profile</button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
