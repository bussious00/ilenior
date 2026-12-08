import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Database,
  Download,
  Edit3,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  PortfolioCategory,
  PortfolioItem,
  StorefrontConfig,
} from '../types/store';

interface StoreCmsPanelProps {
  sessionToken: string;
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  syncMode: 'supabase' | 'express-local';
  supabaseConfigured: boolean;
  onRefreshStorefront: () => Promise<void>;
}

type CmsSection = 'portfolio' | 'pricelist' | 'order' | 'terms-faq' | 'contact-sync';

export const StoreCmsPanel: React.FC<StoreCmsPanelProps> = ({
  sessionToken,
  config,
  portfolio,
  syncMode,
  supabaseConfigured,
  onRefreshStorefront,
}) => {
  const [section, setSection] = useState<CmsSection>('portfolio');
  const [draftConfig, setDraftConfig] = useState<StorefrontConfig>(config);
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pCategory, setPCategory] = useState<PortfolioCategory>('Wording custom');
  const [pExcerpt, setPExcerpt] = useState('');
  const [pFullText, setPFullText] = useState('');
  const [pImageUrl, setPImageUrl] = useState(
    '/src/assets/images/portfolio_velvet_monograph_1796703153285.jpg'
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingPortfolio, setSavingPortfolio] = useState(false);

  const [sqlText, setSqlText] = useState('');
  const [showSql, setShowSql] = useState(false);

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionToken}`,
    }),
    [sessionToken]
  );

  const showToast = (msg: string) => {
    setSaveMessage(msg);
    setTimeout(() => setSaveMessage(''), 2800);
  };

  const handleSaveConfig = async (updated: StorefrontConfig = draftConfig) => {
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/storefront', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(updated),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save changes.');
      await onRefreshStorefront();
      showToast('Storefront synced and saved.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSavingConfig(false);
    }
  };

  const resetPortfolioForm = () => {
    setEditingId(null);
    setPTitle('');
    setPCategory('Wording custom');
    setPExcerpt('');
    setPFullText('');
    setPImageUrl('/src/assets/images/portfolio_velvet_monograph_1796703153285.jpg');
  };

  const startEditPortfolio = (item: PortfolioItem) => {
    setEditingId(item.id);
    setPTitle(item.title);
    setPCategory(item.category);
    setPExcerpt(item.excerpt);
    setPFullText(item.fullText);
    setPImageUrl(item.imageUrl);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          dataUrl,
          mimeType: file.type,
          fileName: file.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setPImageUrl(data.imageUrl);
      showToast('Artwork uploaded.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSavePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) return;
    setSavingPortfolio(true);
    try {
      const trimmedFull = pFullText.trim();
      const payload: Partial<PortfolioItem> = {
        id: editingId ?? undefined,
        title: pTitle.trim(),
        category: pCategory,
        excerpt: pExcerpt.trim() || (trimmedFull ? trimmedFull.slice(0, 140) : ''),
        fullText: trimmedFull,
        imageUrl: pImageUrl,
      };
      const url = editingId ? `/api/admin/portfolio/${editingId}` : '/api/admin/portfolio';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save portfolio work.');
      await onRefreshStorefront();
      resetPortfolioForm();
      showToast(editingId ? 'Portfolio item updated.' : 'Portfolio item published.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSavingPortfolio(false);
    }
  };

  const handleDeletePortfolio = async (id: string) => {
    await fetch(`/api/admin/portfolio/${id}`, { method: 'DELETE', headers: authHeaders });
    await onRefreshStorefront();
    if (editingId === id) resetPortfolioForm();
    showToast('Portfolio item removed.');
  };

  const handleDownloadBackup = async (format: 'json' | 'csv') => {
    const res = await fetch(`/api/admin/backup?format=${format}`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    if (!res.ok) {
      showToast('Failed to export backup.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ilenior-backup.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSchema = async () => {
    if (showSql && sqlText) {
      setShowSql(false);
      return;
    }
    const res = await fetch('/api/admin/supabase-schema', {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    const data = await res.json();
    if (res.ok && data.sql) {
      setSqlText(data.sql);
      setShowSql(true);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* CMS Section Bar */}
      <div className="flex flex-col gap-3 rounded-[8px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible">
          {[
            { id: 'portfolio', label: 'Portfolio manager' },
            { id: 'pricelist', label: 'Pricelist' },
            { id: 'order', label: 'Form order & inrush' },
            { id: 'terms-faq', label: 'Terms & FAQ' },
            { id: 'contact-sync', label: 'Contact & Supabase sync' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id as CmsSection)}
              className={`rounded-[6px] border px-2.5 py-1.5 text-xs transition-all duration-150 whitespace-nowrap shrink-0 sm:px-3 ${
                section === tab.id
                  ? 'border-[#F4DCE4] bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                  : 'border-[#EAE8E4] bg-[#FFFFFF] text-[#8C8C8C] hover:text-[#1A1A1A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:justify-end sm:gap-3">
          {saveMessage && (
            <span className="highlight-cream inline-flex items-center gap-1 font-medium text-[#1A1A1A]">
              <Check className="h-3 w-3" />
              {saveMessage}
            </span>
          )}
          <span className="text-[#8C8C8C]">
            Storage: {syncMode === 'supabase' ? 'Supabase DB + Storage' : 'Express Local Store'}
          </span>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={section}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* 1. Portfolio Manager (No Availability status) */}
          {section === 'portfolio' && (
            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSavePortfolio}
                className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#1A1A1A]">
                    {editingId ? '▼ Edit portfolio piece' : '▼ Add portfolio piece'}
                  </h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetPortfolioForm}
                      className="text-xs text-[#8C8C8C] underline underline-offset-4 hover:text-[#1A1A1A]"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">Title</label>
                  <input
                    type="text"
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="e.g. Velvet dusk monologue"
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1A1A1A]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">Category</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value as PortfolioCategory)}
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-2 text-xs"
                  >
                    <option value="Wording custom">Wording custom</option>
                    <option value="Biography">Biography</option>
                    <option value="Pinned">Pinned</option>
                    <option value="BA needs">BA needs</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">
                    Preview artwork (upload to Storage or paste URL)
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={pImageUrl}
                      onChange={(e) => setPImageUrl(e.target.value)}
                      className="flex-1 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-xs"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#EAE8E4] bg-[#FDF0F4] px-3 py-2 text-xs font-medium text-[#1A1A1A] hover:bg-[#F6EFD8]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">Short card excerpt</label>
                  <textarea
                    rows={2}
                    value={pExcerpt}
                    onChange={(e) => setPExcerpt(e.target.value)}
                    placeholder="Brief preview excerpt shown on the portfolio card..."
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-2.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">
                    Full wording text (optional · {pFullText.length} chars)
                  </label>
                  <textarea
                    rows={5}
                    value={pFullText}
                    onChange={(e) => setPFullText(e.target.value)}
                    placeholder="Optional — leave blank if the uploaded image already contains the wording..."
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPortfolio}
                  className="w-full rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] disabled:opacity-50"
                >
                  {savingPortfolio
                    ? 'Saving...'
                    : editingId
                      ? 'Update portfolio item'
                      : 'Publish to portfolio'}
                </button>
              </form>

              <div className="space-y-3 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-7">
                <h3 className="text-base font-semibold text-[#1A1A1A]">
                  ★ Published works ({portfolio.length})
                </h3>
                <div className="divide-y divide-[#E5E5E5] border-t border-[#E5E5E5]">
                  {portfolio.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 py-3.5 sm:gap-4 sm:py-4">
                      <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-auto max-h-24 w-16 shrink-0 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] object-contain sm:w-20"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8C8C8C]">
                            <span>{item.category}</span>
                            {item.characterCount > 0 && (
                              <>
                                <span>·</span>
                                <span className="tabular-nums">{item.characterCount} chars</span>
                              </>
                            )}
                          </div>
                          <h4 className="mt-1 text-sm font-semibold text-[#1A1A1A]">
                            {item.title}
                          </h4>
                          {item.excerpt?.trim() && (
                            <p className="mt-1 line-clamp-2 text-xs text-[#8C8C8C]">{item.excerpt}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditPortfolio(item)}
                          aria-label="Edit item"
                          className="rounded border border-[#EAE8E4] p-1.5 text-[#1A1A1A] hover:bg-[#FAF8F5]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePortfolio(item.id)}
                          aria-label="Delete item"
                          className="rounded border border-[#EAE8E4] p-1.5 text-[#8C8C8C] hover:bg-[#FDF0F4] hover:text-[#1A1A1A]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Pricelist Editor */}
          {section === 'pricelist' && (
            <div className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:space-y-5 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#1A1A1A]">★ Edit dynamic pricelist</h3>
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => handleSaveConfig()}
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#1A1A1A] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] sm:px-4"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingConfig ? 'Saving...' : 'Save pricelist'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
                {draftConfig.pricelist.map((cat, cIdx) => (
                  <div
                    key={cat.id}
                    className="space-y-3 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 sm:p-4"
                  >
                    <input
                      type="text"
                      value={cat.title}
                      onChange={(e) => {
                        const next = { ...draftConfig };
                        next.pricelist[cIdx] = { ...cat, title: e.target.value };
                        setDraftConfig(next);
                      }}
                      className="w-full border-b border-[#E5E5E5] bg-transparent pb-1 text-sm font-semibold text-[#1A1A1A] focus:outline-none"
                    />
                    <div className="space-y-2.5 sm:space-y-2">
                      {cat.items.map((row, rIdx) => (
                        <div key={row.id} className="grid grid-cols-12 gap-1.5 text-xs sm:gap-2">
                          <input
                            type="text"
                            value={row.label}
                            onChange={(e) => {
                              const next = structuredClone(draftConfig);
                              next.pricelist[cIdx].items[rIdx].label = e.target.value;
                              setDraftConfig(next);
                            }}
                            className="col-span-12 rounded border border-[#EAE8E4] bg-[#FFFFFF] px-2 py-1.5 sm:col-span-5"
                          />
                          <input
                            type="text"
                            value={row.detail}
                            onChange={(e) => {
                              const next = structuredClone(draftConfig);
                              next.pricelist[cIdx].items[rIdx].detail = e.target.value;
                              setDraftConfig(next);
                            }}
                            className="col-span-7 rounded border border-[#EAE8E4] bg-[#FFFFFF] px-2 py-1.5 sm:col-span-4"
                          />
                          <input
                            type="text"
                            value={row.price}
                            onChange={(e) => {
                              const next = structuredClone(draftConfig);
                              next.pricelist[cIdx].items[rIdx].price = e.target.value;
                              setDraftConfig(next);
                            }}
                            className="col-span-5 rounded border border-[#EAE8E4] bg-[#FFFFFF] px-2 py-1.5 font-mono sm:col-span-3"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = structuredClone(draftConfig);
                        next.pricelist[cIdx].items.push({
                          id: `tier-${Date.now()}`,
                          label: 'New tier',
                          detail: 'Details',
                          price: 'Rp 0',
                        });
                        setDraftConfig(next);
                      }}
                      className="inline-flex items-center gap-1 text-xs underline underline-offset-4 hover:opacity-70"
                    >
                      <Plus className="h-3 w-3" />
                      Add tier row
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Form Order & Inrush Info */}
          {section === 'order' && (
            <div className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:space-y-5 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#1A1A1A]">
                  ★ Edit form order &amp; static informations
                </h3>
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => handleSaveConfig()}
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#1A1A1A] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] sm:px-4"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save changes
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#8C8C8C]">
                    Form order template (tap-to-copy for buyers)
                  </label>
                  <textarea
                    rows={15}
                    value={draftConfig.formOrderTemplate}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, formOrderTemplate: e.target.value })
                    }
                    className="mt-2 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 font-mono text-xs leading-relaxed"
                  />
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#8C8C8C]">
                      Inrush tiers (static info block)
                    </label>
                    <div className="mt-2 space-y-2">
                      {draftConfig.inrushTiers.map((tier, idx) => (
                        <div key={idx} className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={tier.duration}
                            onChange={(e) => {
                              const next = structuredClone(draftConfig);
                              next.inrushTiers[idx].duration = e.target.value;
                              setDraftConfig(next);
                            }}
                            className="rounded border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            value={tier.fee}
                            onChange={(e) => {
                              const next = structuredClone(draftConfig);
                              next.inrushTiers[idx].fee = e.target.value;
                              setDraftConfig(next);
                            }}
                            className="rounded border border-[#EAE8E4] bg-[#FAF8F5] px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#8C8C8C]">
                      Inrush &amp; turnaround notes (one per line)
                    </label>
                    <textarea
                      rows={4}
                      value={draftConfig.inrushNotes.join('\n')}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          inrushNotes: e.target.value.split('\n').filter(Boolean),
                        })
                      }
                      className="mt-2 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3 text-xs leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. Bilingual Terms & FAQ */}
          {section === 'terms-faq' && (
            <div className="space-y-5 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:space-y-6 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#1A1A1A]">
                  ★ Edit bilingual terms &amp; FAQ
                </h3>
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => handleSaveConfig()}
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#1A1A1A] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] sm:px-4"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save changes
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#8C8C8C]">Terms (Bahasa Indonesia)</p>
                  {draftConfig.termsId.map((clause, idx) => (
                    <textarea
                      key={idx}
                      rows={3}
                      value={clause}
                      onChange={(e) => {
                        const next = structuredClone(draftConfig);
                        next.termsId[idx] = e.target.value;
                        setDraftConfig(next);
                      }}
                      className="w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-2.5 text-xs leading-relaxed"
                    />
                  ))}
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#8C8C8C]">Terms (English)</p>
                  {draftConfig.termsEn.map((clause, idx) => (
                    <textarea
                      key={idx}
                      rows={3}
                      value={clause}
                      onChange={(e) => {
                        const next = structuredClone(draftConfig);
                        next.termsEn[idx] = e.target.value;
                        setDraftConfig(next);
                      }}
                      className="w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-2.5 text-xs leading-relaxed"
                    />
                  ))}
                </div>
              </div>

              <div className="border-t border-[#E5E5E5] pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#8C8C8C]">FAQ items</p>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig({
                        ...draftConfig,
                        faq: [
                          ...draftConfig.faq,
                          {
                            id: `faq-${Date.now()}`,
                            question: 'New question',
                            answer: 'Answer...',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs underline underline-offset-4 hover:opacity-70"
                  >
                    <Plus className="h-3 w-3" />
                    Add FAQ
                  </button>
                </div>
                <div className="mt-3 space-y-3">
                  {draftConfig.faq.map((item, idx) => (
                    <div
                      key={item.id}
                      className="space-y-2 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.question}
                          onChange={(e) => {
                            const next = structuredClone(draftConfig);
                            next.faq[idx].question = e.target.value;
                            setDraftConfig(next);
                          }}
                          className="flex-1 rounded border border-[#EAE8E4] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              faq: draftConfig.faq.filter((f) => f.id !== item.id),
                            })
                          }
                          className="text-[#8C8C8C] hover:text-[#1A1A1A]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={item.answer}
                        onChange={(e) => {
                          const next = structuredClone(draftConfig);
                          next.faq[idx].answer = e.target.value;
                          setDraftConfig(next);
                        }}
                        className="w-full rounded border border-[#EAE8E4] bg-[#FFFFFF] p-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. Contact & Supabase Sync / Backup (No Text link label) */}
          {section === 'contact-sync' && (
            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#1A1A1A]">▼ Edit contact link</h3>
                  <button
                    type="button"
                    disabled={savingConfig}
                    onClick={() => handleSaveConfig()}
                    className="inline-flex items-center gap-2 rounded-[6px] bg-[#1A1A1A] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333] sm:px-4"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save contact
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">
                    Contact link label (non-numeric)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.contact.callLabel}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        contact: { ...draftConfig.contact, callLabel: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">
                    Destination URL (hidden behind label)
                  </label>
                  <input
                    type="url"
                    value={draftConfig.contact.whatsappUrl}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        contact: { ...draftConfig.contact, whatsappUrl: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#8C8C8C]">Operating hours display</label>
                  <input
                    type="text"
                    value={draftConfig.contact.operatingHours}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        contact: { ...draftConfig.contact, operatingHours: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-4 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5 lg:col-span-6">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#8C8C8C]" />
                  <h3 className="text-base font-semibold text-[#1A1A1A]">
                    Supabase sync &amp; backup
                  </h3>
                </div>

                <div className="featured-pink-box p-4 text-xs leading-relaxed text-[#1A1A1A]">
                  <p className="font-semibold">
                    ◇ Active persistence:{' '}
                    {syncMode === 'supabase'
                      ? 'Connected to Supabase (PostgreSQL + Storage)'
                      : supabaseConfigured
                        ? 'Supabase credentials detected (run SQL schema below to activate tables)'
                        : 'Express server local store (set SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in Secrets to enable cloud sync)'}
                  </p>
                  <p className="mt-1 text-[#8C8C8C]">
                    Last storefront update: {new Date(config.updatedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadBackup('json')}
                    className="inline-flex items-center gap-2 rounded-[6px] bg-[#1A1A1A] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#333333]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export backup JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadBackup('csv')}
                    className="inline-flex items-center gap-2 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-4 py-2 text-xs font-medium text-[#1A1A1A] hover:bg-[#F6EFD8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export backup CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSchema}
                    className="inline-flex items-center gap-2 rounded-[6px] border border-[#EAE8E4] bg-[#FFFFFF] px-4 py-2 text-xs text-[#8C8C8C] hover:text-[#1A1A1A]"
                  >
                    {showSql ? 'Hide Supabase SQL & RLS' : 'View Supabase SQL & RLS'}
                  </button>
                </div>

                {showSql && sqlText && (
                  <div className="space-y-2 rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-4 text-[#1A1A1A]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        supabase/schema.sql (Tables, RLS &amp; Storage bucket)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(sqlText);
                          showToast('SQL schema copied.');
                        }}
                        className="underline underline-offset-4 hover:opacity-70"
                      >
                        Copy SQL
                      </button>
                    </div>
                    <pre className="max-h-60 overflow-auto font-mono text-[11px] leading-relaxed text-[#1A1A1A]/85">
                      {sqlText}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
