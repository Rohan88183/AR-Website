import React, { useEffect, useState } from 'react';
import {
  Monitor,
  Smartphone,
  Save,
  Globe,
  EyeOff,
  History,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  RotateCcw,
  ExternalLink,
  QrCode,
} from 'lucide-react';
import { MiniWebsiteRenderer, type WebsiteSection, type WebsiteTheme } from '../../components/MiniWebsiteRenderer';
import { QrPreviewCard } from '../../components/QrPreviewCard';
import { apiFetch, formatDate } from '../../lib/api';

interface BuilderProps {
  clients: Array<{ id: string; business_name: string }>;
  templates: Array<{ id: string; name: string; category: string }>;
  onCreatedOrUpdated?: () => void;
}

interface WebsiteSummary {
  id: string;
  client_id: string;
  client_business_name: string;
  reseller_slug: string;
  slug: string;
  business_name: string;
  status: string;
  visit_count: number;
}

interface RevisionItem {
  id: string;
  version_number: number;
  note: string;
  created_at: string;
}

const SECTION_PRESETS: Record<string, { title: string; content: Record<string, unknown> }> = {
  hero: {
    title: 'Hero Banner',
    content: { eyebrow: 'Welcome', headline: 'Your Trusted Local Partner', subheadline: 'Quality service and transparent pricing.', ctaLabel: 'Contact Us', ctaHref: '#inquiry', coverImage: '' },
  },
  about: {
    title: 'About Us',
    content: { heading: 'Who We Are', body: 'Share your company background and core strengths.', highlights: ['Verified Quality', 'Fast Support', 'Transparent Billing'] },
  },
  services: {
    title: 'Products & Services',
    content: { heading: 'Our Services', items: [{ name: 'Core Service Package', description: 'Complete end-to-end delivery.', price: '₹2,500' }] },
  },
  pricing: {
    title: 'Pricing Section',
    content: { heading: 'Plans', plans: [{ name: 'Standard Plan', price: '₹4,999', features: ['Setup Included', 'Annual Support'] }] },
  },
  gallery: {
    title: 'Image Gallery',
    content: { heading: 'Gallery', images: [{ caption: 'Showcase Image', url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80' }] },
  },
  testimonials: {
    title: 'Testimonials',
    content: { heading: 'Client Feedback', items: [{ author: 'Client Name', role: 'Verified Customer', quote: 'Prompt delivery and clear communication.' }] },
  },
  contact: {
    title: 'Contact & Maps',
    content: { phone: '+91 98200 00000', whatsapp: '919820000000', email: 'hello@business.example', address: 'City Center, India', mapsUrl: 'https://maps.google.com', socials: { instagram: '', linkedin: '' } },
  },
  inquiry: {
    title: 'Inquiry Form',
    content: { heading: 'Send an Inquiry', submitLabel: 'Submit Inquiry' },
  },
};

export function MiniWebsiteBuilder({ clients, templates, onCreatedOrUpdated }: BuilderProps) {
  const [websites, setWebsites] = useState<WebsiteSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Create new site modal/inline state
  const [showCreate, setShowCreate] = useState(false);
  const [newForm, setNewForm] = useState({ clientId: '', templateId: '', businessName: '', slug: '' });

  // Active editor state
  const [businessName, setBusinessName] = useState('');
  const [slug, setSlug] = useState('');
  const [resellerSlug, setResellerSlug] = useState('');
  const [status, setStatus] = useState('draft');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [customFooter, setCustomFooter] = useState('');
  const [theme, setTheme] = useState<WebsiteTheme>({ primaryColor: '#0F4C3A', accentColor: '#B45309', backgroundColor: '#FAF9F6', surfaceColor: '#FFFFFF', textColor: '#111315', fontFamily: 'Plus Jakarta Sans', layoutStyle: 'editorial' });
  const [sections, setSections] = useState<WebsiteSection[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [qrCode, setQrCode] = useState<{ short_code: string; scan_count: number } | null>(null);

  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [activeEditorTab, setActiveEditorTab] = useState<'sections' | 'design' | 'seo' | 'revisions' | 'qr'>('sections');
  const [expandedSectionId, setExpandedSectionId] = useState<string>('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadList = async (selectTarget?: string) => {
    const res = await apiFetch<{ websites: WebsiteSummary[] }>('/api/reseller/websites');
    setWebsites(res.websites);
    const nextId = selectTarget || selectedId || res.websites[0]?.id || '';
    if (nextId) setSelectedId(nextId);
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    apiFetch<{
      website: {
        id: string;
        business_name: string;
        slug: string;
        reseller_slug: string;
        status: string;
        theme_config: WebsiteTheme;
        seo_title?: string;
        seo_description?: string;
        custom_footer?: string;
        sections: WebsiteSection[];
      };
      revisions: RevisionItem[];
      qrCode: { short_code: string; scan_count: number } | null;
    }>(`/api/reseller/websites/${selectedId}`)
      .then((res) => {
        const w = res.website;
        setBusinessName(w.business_name);
        setSlug(w.slug);
        setResellerSlug(w.reseller_slug);
        setStatus(w.status);
        setTheme(w.theme_config || {});
        setSeoTitle(w.seo_title || '');
        setSeoDescription(w.seo_description || '');
        setCustomFooter(w.custom_footer || '');
        setSections(w.sections || []);
        setRevisions(res.revisions || []);
        setQrCode(res.qrCode);
        if (w.sections?.[0]) setExpandedSectionId(w.sections[0].id);
      })
      .finally(() => setLoading(false));
  }, [selectedId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch<{ websiteId: string }>('/api/reseller/websites', {
        method: 'POST',
        body: JSON.stringify(newForm),
      });
      setShowCreate(false);
      setNewForm({ clientId: '', templateId: '', businessName: '', slug: '' });
      await loadList(res.websiteId);
      onCreatedOrUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create mini website');
    }
  };

  const handleSave = async (note = 'Editor update') => {
    if (!selectedId) return;
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ slug: string; version: number }>(`/api/reseller/websites/${selectedId}`, {
        method: 'PUT',
        body: JSON.stringify({ businessName, slug, themeConfig: theme, seoTitle, seoDescription, customFooter, sections, revisionNote: note }),
      });
      setSlug(res.slug);
      setNotice(`Draft saved (Revision v${res.version})`);
      const detail = await apiFetch<{ revisions: RevisionItem[] }>(`/api/reseller/websites/${selectedId}`);
      setRevisions(detail.revisions);
      await loadList(selectedId);
      onCreatedOrUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const togglePublish = async (publish: boolean) => {
    if (!selectedId) return;
    await handleSave(publish ? 'Pre-publish snapshot' : 'Unpublished');
    const res = await apiFetch<{ status: string }>(`/api/reseller/websites/${selectedId}/publish`, {
      method: 'POST',
      body: JSON.stringify({ publish }),
    });
    setStatus(res.status);
    setNotice(publish ? 'Website is now live!' : 'Website unpublished.');
    await loadList(selectedId);
    onCreatedOrUpdated?.();
  };

  const restoreRevision = async (revId: string) => {
    if (!selectedId) return;
    await apiFetch(`/api/reseller/websites/${selectedId}/restore/${revId}`, { method: 'POST' });
    const wRes = await apiFetch<{ website: { theme_config: WebsiteTheme; sections: WebsiteSection[] } }>(`/api/reseller/websites/${selectedId}`);
    setTheme(wRes.website.theme_config);
    setSections(wRes.website.sections);
    setNotice('Revision restored into editor.');
  };

  const uploadMedia = async (file: File, onUrl: (url: string) => void) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiFetch<{ url: string }>('/api/reseller/upload', { method: 'POST', body: fd });
    onUrl(res.url);
  };

  const moveSection = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setSections(copy);
  };

  const addSection = (type: string) => {
    const preset = SECTION_PRESETS[type] || { title: type, content: {} };
    const id = `sec-${Date.now()}`;
    setSections([...sections, { id, section_type: type, title: preset.title, is_visible: true, content: JSON.parse(JSON.stringify(preset.content)) }]);
    setExpandedSectionId(id);
  };

  const updateSectionContent = (id: string, patch: Record<string, unknown>) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, content: { ...s.content, ...patch } } : s)));
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="rounded-2xl border border-[#E5E1D8] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-[#D7D1C5] bg-[#FAF9F6] px-3 py-2 text-sm font-semibold min-w-[220px]"
          >
            {websites.length === 0 && <option value="">No mini websites yet</option>}
            {websites.map((w) => (
              <option key={w.id} value={w.id}>
                {w.business_name} ({w.status})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F4C3A] text-[#0F4C3A] px-3 py-2 text-xs font-semibold hover:bg-emerald-50"
          >
            <Plus className="w-3.5 h-3.5" /> New Mini Website
          </button>
        </div>

        {selectedId && (
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-mono uppercase font-semibold ${status === 'published' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
              {status}
            </span>
            <button type="button" onClick={() => handleSave('Manual draft save')} className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2 text-xs font-semibold hover:bg-[#FAF9F6]">
              <Save className="w-3.5 h-3.5" /> Save Draft
            </button>
            {status === 'published' ? (
              <>
                <button type="button" onClick={() => togglePublish(false)} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 px-3.5 py-2 text-xs font-semibold">
                  <EyeOff className="w-3.5 h-3.5" /> Unpublish
                </button>
                <a href={`/r/${resellerSlug}/${slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C3A] text-white px-3.5 py-2 text-xs font-semibold">
                  View Live <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </>
            ) : (
              <button type="button" onClick={() => togglePublish(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C3A] text-white px-3.5 py-2 text-xs font-semibold">
                <Globe className="w-3.5 h-3.5" /> Publish Live
              </button>
            )}
          </div>
        )}
      </div>

      {notice && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900">{notice}</div>}
      {error && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{error}</div>}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-[#0F4C3A] bg-white p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold mb-1">Client *</label>
            <select required value={newForm.clientId} onChange={(e) => setNewForm({ ...newForm, clientId: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs bg-white">
              <option value="">Select client...</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Template *</label>
            <select value={newForm.templateId} onChange={(e) => setNewForm({ ...newForm, templateId: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs bg-white">
              <option value="">Default Template</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Business Name *</label>
            <input required value={newForm.businessName} onChange={(e) => setNewForm({ ...newForm, businessName: e.target.value })} placeholder="Acme Bakery" className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Custom Slug</label>
            <input value={newForm.slug} onChange={(e) => setNewForm({ ...newForm, slug: e.target.value })} placeholder="acme-bakery" className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-xs font-mono" />
          </div>
          <button className="rounded-lg bg-[#0F4C3A] text-white py-2 px-4 text-xs font-semibold">Create Site</button>
        </form>
      )}

      {selectedId && !loading && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Inspector Panel */}
          <div className="xl:col-span-5 rounded-2xl border border-[#E5E1D8] bg-white overflow-hidden">
            <div className="flex border-b border-[#E5E1D8] bg-[#FAF9F6] text-xs font-semibold overflow-x-auto">
              {[
                ['sections', 'Sections'],
                ['design', 'Design & Brand'],
                ['seo', 'Slug & SEO'],
                ['revisions', 'Revisions'],
                ['qr', 'QR Code'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActiveEditorTab(k as typeof activeEditorTab)}
                  className={`px-3.5 py-2.5 whitespace-nowrap border-b-2 ${
                    activeEditorTab === k ? 'border-[#0F4C3A] text-[#0F4C3A] bg-white' : 'border-transparent text-[#525866]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="p-4 max-h-[650px] overflow-y-auto space-y-4">
              {activeEditorTab === 'sections' && (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-[#EFECE4]">
                    <span className="text-[11px] font-mono uppercase text-[#525866] mr-1">Add Section:</span>
                    {Object.keys(SECTION_PRESETS).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => addSection(type)}
                        className="rounded-md border border-[#E5E1D8] bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium capitalize hover:border-[#0F4C3A]"
                      >
                        + {type}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {sections.map((sec, idx) => {
                      const open = expandedSectionId === sec.id;
                      const c = sec.content || {};
                      return (
                        <div
                          key={sec.id}
                          draggable
                          onDragStart={() => setDragIdx(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (dragIdx !== null && dragIdx !== idx) moveSection(dragIdx, idx - dragIdx);
                            setDragIdx(null);
                          }}
                          className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6]"
                        >
                          <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedSectionId(open ? '' : sec.id)}
                              className="text-left text-xs font-semibold text-[#111315] flex-1"
                            >
                              {idx + 1}. {sec.title || sec.section_type} <span className="font-mono text-[10px] text-[#525866]">({sec.section_type})</span>
                            </button>
                            <div className="flex items-center gap-1">
                              <button type="button" onClick={() => moveSection(idx, -1)} className="p-1 text-[#525866] hover:text-[#111315]" title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                              <button type="button" onClick={() => moveSection(idx, 1)} className="p-1 text-[#525866] hover:text-[#111315]" title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                              <button type="button" onClick={() => setSections(sections.filter((x) => x.id !== sec.id))} className="p-1 text-red-600 hover:bg-red-50 rounded" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </div>

                          {open && (
                            <div className="p-3 border-t border-[#E5E1D8] bg-white space-y-2.5 text-xs">
                              <label className="flex items-center gap-2 text-xs">
                                <input
                                  type="checkbox"
                                  checked={sec.is_visible !== false}
                                  onChange={(e) => setSections(sections.map((s) => (s.id === sec.id ? { ...s, is_visible: e.target.checked } : s)))}
                                />
                                Visible on live website
                              </label>

                              {sec.section_type === 'hero' && (
                                <>
                                  <input placeholder="Eyebrow" value={String(c.eyebrow || '')} onChange={(e) => updateSectionContent(sec.id, { eyebrow: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <input placeholder="Headline" value={String(c.headline || '')} onChange={(e) => updateSectionContent(sec.id, { headline: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <textarea rows={2} placeholder="Subheadline" value={String(c.subheadline || '')} onChange={(e) => updateSectionContent(sec.id, { subheadline: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <input placeholder="CTA Button Label" value={String(c.ctaLabel || '')} onChange={(e) => updateSectionContent(sec.id, { ctaLabel: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <label className="inline-flex items-center gap-1.5 rounded border border-[#D7D1C5] px-2.5 py-1.5 cursor-pointer">
                                    <Upload className="w-3.5 h-3.5" /> Upload Cover Image
                                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadMedia(e.target.files[0], (url) => updateSectionContent(sec.id, { coverImage: url }))} />
                                  </label>
                                </>
                              )}

                              {sec.section_type === 'about' && (
                                <>
                                  <input placeholder="Heading" value={String(c.heading || '')} onChange={(e) => updateSectionContent(sec.id, { heading: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <textarea rows={3} placeholder="About text" value={String(c.body || '')} onChange={(e) => updateSectionContent(sec.id, { body: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                </>
                              )}

                              {sec.section_type === 'contact' && (
                                <>
                                  <input placeholder="Phone" value={String(c.phone || '')} onChange={(e) => updateSectionContent(sec.id, { phone: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <input placeholder="WhatsApp Number (with country code)" value={String(c.whatsapp || '')} onChange={(e) => updateSectionContent(sec.id, { whatsapp: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <input placeholder="Email" value={String(c.email || '')} onChange={(e) => updateSectionContent(sec.id, { email: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <input placeholder="Address" value={String(c.address || '')} onChange={(e) => updateSectionContent(sec.id, { address: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                  <input placeholder="Google Maps URL" value={String(c.mapsUrl || '')} onChange={(e) => updateSectionContent(sec.id, { mapsUrl: e.target.value })} className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5" />
                                </>
                              )}

                              {['services', 'pricing', 'gallery', 'testimonials', 'inquiry'].includes(sec.section_type) && (
                                <div>
                                  <label className="block text-[11px] font-mono text-[#525866] mb-1">Section Content (JSON)</label>
                                  <textarea
                                    rows={6}
                                    value={JSON.stringify(c, null, 2)}
                                    onChange={(e) => {
                                      try {
                                        const parsed = JSON.parse(e.target.value);
                                        setSections(sections.map((s) => (s.id === sec.id ? { ...s, content: parsed } : s)));
                                      } catch {
                                        // Allow intermediate typing
                                      }
                                    }}
                                    className="w-full rounded border border-[#D7D1C5] px-2.5 py-1.5 font-mono text-[11px]"
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeEditorTab === 'design' && (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Business Name</label>
                    <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Primary Color</label>
                      <input type="color" value={theme.primaryColor || '#0F4C3A'} onChange={(e) => setTheme({ ...theme, primaryColor: e.target.value })} className="w-full h-9 rounded border border-[#D7D1C5]" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Accent Color</label>
                      <input type="color" value={theme.accentColor || '#B45309'} onChange={(e) => setTheme({ ...theme, accentColor: e.target.value })} className="w-full h-9 rounded border border-[#D7D1C5]" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Background Color</label>
                      <input type="color" value={theme.backgroundColor || '#FAF9F6'} onChange={(e) => setTheme({ ...theme, backgroundColor: e.target.value })} className="w-full h-9 rounded border border-[#D7D1C5]" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Typography</label>
                      <select value={theme.fontFamily || 'Plus Jakarta Sans'} onChange={(e) => setTheme({ ...theme, fontFamily: e.target.value })} className="w-full rounded-lg border border-[#D7D1C5] px-2.5 py-2 bg-white">
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Instrument Serif">Instrument Serif</option>
                        <option value="Georgia, serif">Editorial Serif</option>
                        <option value="system-ui, sans-serif">Clean System Sans</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Business Logo</label>
                    <label className="inline-flex items-center gap-2 rounded-lg border border-[#D7D1C5] px-3 py-2 cursor-pointer hover:bg-[#FAF9F6]">
                      <Upload className="w-3.5 h-3.5" /> Upload Logo Image
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadMedia(e.target.files[0], (url) => setTheme({ ...theme, logoUrl: url }))} />
                    </label>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Custom Footer Text</label>
                    <input value={customFooter} onChange={(e) => setCustomFooter(e.target.value)} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  </div>
                </div>
              )}

              {activeEditorTab === 'seo' && (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Custom URL Slug</label>
                    <input value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 font-mono" />
                    <p className="text-[11px] text-[#525866] mt-1">Live path: /r/{resellerSlug}/{slug}</p>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">SEO Title</label>
                    <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">SEO Meta Description</label>
                    <textarea rows={3} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2" />
                  </div>
                </div>
              )}

              {activeEditorTab === 'revisions' && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111315]">
                    <History className="w-4 h-4 text-[#0F4C3A]" /> Saved Revisions
                  </div>
                  {revisions.map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold">Version {rev.version_number}</p>
                        <p className="text-[#525866] text-[11px]">{rev.note} • {formatDate(rev.created_at)}</p>
                      </div>
                      <button type="button" onClick={() => restoreRevision(rev.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#D7D1C5] bg-white px-2.5 py-1 font-semibold hover:bg-[#F2EFE9]">
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activeEditorTab === 'qr' && (
                <div className="space-y-3">
                  {qrCode ? (
                    <QrPreviewCard shortCode={qrCode.short_code} title={`${businessName} QR (${qrCode.scan_count} scans)`} size={180} />
                  ) : (
                    <p className="text-xs text-[#525866] flex items-center gap-1.5"><QrCode className="w-4 h-4" /> Provision a QR tool linked to this website from the QR Tools tab.</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Live Preview Pane */}
          <div className="xl:col-span-7 rounded-2xl border border-[#E5E1D8] bg-[#F2EFE9] overflow-hidden">
            <div className="bg-white border-b border-[#E5E1D8] px-4 py-2.5 flex items-center justify-between">
              <span className="font-mono text-xs text-[#525866]">Live Preview • /r/{resellerSlug}/{slug}</span>
              <div className="inline-flex rounded-lg border border-[#E5E1D8] bg-[#FAF9F6] p-0.5">
                <button type="button" onClick={() => setPreviewMode('desktop')} className={`p-1.5 rounded ${previewMode === 'desktop' ? 'bg-white shadow-sm text-[#0F4C3A]' : 'text-[#525866]'}`}>
                  <Monitor className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setPreviewMode('mobile')} className={`p-1.5 rounded ${previewMode === 'mobile' ? 'bg-white shadow-sm text-[#0F4C3A]' : 'text-[#525866]'}`}>
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6 max-h-[650px] overflow-y-auto">
              <MiniWebsiteRenderer
                businessName={businessName || 'Untitled Business'}
                theme={theme}
                sections={sections}
                customFooter={customFooter}
                previewMode={previewMode}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
