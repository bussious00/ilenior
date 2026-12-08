import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, ChevronDown, Copy, Send, X, ZoomIn } from 'lucide-react';
import type { PortfolioItem, StorefrontConfig } from '../types/store';
import { RetroBrowserFrame, type BrowserTabOption } from './RetroBrowserFrame';

interface BuyerDashboardProps {
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  onRefresh: () => Promise<void>;
}

type BuyerTabId = 'contact' | 'portfolio' | 'pricelist' | 'order' | 'terms' | 'faq';

const BUYER_TABS: BrowserTabOption[] = [
  { id: 'contact', label: 'Contact' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'pricelist', label: 'Pricelist' },
  { id: 'order', label: 'Form order' },
  { id: 'terms', label: 'Terms' },
  { id: 'faq', label: 'FAQ' },
];

const SafeImage: React.FC<{ src: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = '',
}) => {
  const [errored, setErrored] = useState(false);

  if (errored || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#FAF8F5] p-6 text-center text-[#8C8C8C] ${className}`}
      >
        <span className="text-sm font-medium text-[#1A1A1A]">★ ilenior</span>
        <span className="mt-1 text-xs text-[#8C8C8C]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};

export const BuyerDashboard: React.FC<BuyerDashboardProps> = ({
  config,
  portfolio,
  onRefresh,
}) => {
  const [history, setHistory] = useState<BuyerTabId[]>(['contact']);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedWork, setSelectedWork] = useState<PortfolioItem | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const [copiedForm, setCopiedForm] = useState(false);
  const [termsLang, setTermsLang] = useState<'id' | 'en'>('id');
  const [openFaqId, setOpenFaqId] = useState<string | null>(config.faq[0]?.id ?? null);

  const activeTab = history[historyIdx] ?? 'contact';

  const navigateTo = (tab: BuyerTabId) => {
    if (tab === activeTab) return;
    const nextHistory = [...history.slice(0, historyIdx + 1), tab];
    setHistory(nextHistory);
    setHistoryIdx(nextHistory.length - 1);
  };

  const handleBack = () => {
    if (historyIdx > 0) setHistoryIdx(historyIdx - 1);
  };

  const handleForward = () => {
    if (historyIdx < history.length - 1) setHistoryIdx(historyIdx + 1);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh().catch(() => {});
    setTimeout(() => setRefreshing(false), 400);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedImage) {
          setZoomedImage(null);
        } else {
          setSelectedWork(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedImage]);

  const handleCopyFormOrder = async () => {
    try {
      await navigator.clipboard.writeText(config.formOrderTemplate);
      setCopiedForm(true);
      setTimeout(() => setCopiedForm(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = config.formOrderTemplate;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedForm(true);
      setTimeout(() => setCopiedForm(false), 2400);
    }
  };

  const activeTerms = termsLang === 'id' ? config.termsId : config.termsEn;

  return (
    <>
      <RetroBrowserFrame
        title="ilenior"
        maxWidthClass="max-w-[840px]"
        tabs={BUYER_TABS}
        activeTab={activeTab}
        onSelectTab={(id) => navigateTo(id as BuyerTabId)}
        canGoBack={historyIdx > 0}
        canGoForward={historyIdx < history.length - 1}
        onBack={handleBack}
        onForward={handleForward}
        onPlusAction={() => navigateTo('order')}
        onDownloadAction={() => navigateTo('pricelist')}
        onRefresh={handleRefresh}
        onCloseAction={() => navigateTo('contact')}
        refreshing={refreshing}
        footerText="( ilenior wording studio )"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* TAB 1: CONTACT / ABOUT (No media, single contact link) */}
            {activeTab === 'contact' && (
              <div className="space-y-4 sm:space-y-6">
                <div className="flex items-start justify-between gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <h1 className="text-xl font-bold tracking-tight text-[#1A1A1A] sm:text-[28px]">
                      {config.brandHandle}
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-[#1A1A1A] sm:mt-2.5 sm:text-[15px]">
                      <span className="highlight-cream font-medium">curated wording</span> ★
                      biography, pinned, and business needs crafted in quiet detail ♡
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8C8C8C] sm:mt-2 sm:text-sm">
                      {config.brandSubtitle}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => navigateTo('portfolio')}
                    aria-label="Open portfolio"
                    title="Browse portfolio"
                    className="shrink-0 rounded p-1.5 text-[#1A1A1A] transition-colors hover:bg-[#FAF8F5]"
                  >
                    <ArrowRight className="h-5 w-5" />
                  </motion.button>
                </div>

                <hr className="border-t border-[#E5E5E5]" />

                {/* Soft Pastel Pink Featured Box for Contact (Single link: call me (benya)) */}
                <div className="featured-pink-box p-3.5 sm:p-5">
                  <p className="text-sm font-semibold text-[#1A1A1A]">▼ contact information</p>
                  <ul className="mt-3 space-y-2 pl-2 text-sm text-[#1A1A1A]">
                    <li className="flex items-center gap-2.5">
                      <span className="text-xs text-[#1A1A1A]" aria-hidden="true">
                        ◇
                      </span>
                      <a
                        href={config.contact.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-[#1A1A1A]/70 underline-offset-4 transition-opacity hover:opacity-70"
                      >
                        {config.contact.callLabel}
                      </a>
                    </li>
                  </ul>
                  <p className="mt-3.5 text-xs text-[#8C8C8C]">
                    Direct inquiries only · Operating hours {config.contact.operatingHours}
                  </p>
                </div>

                {/* Clean Full-Width Studio Overview (No Media) */}
                <div className="space-y-3 border-t border-[#E5E5E5] pt-6">
                  <p className="text-sm font-semibold text-[#1A1A1A]">★ studio overview</p>
                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3">
                      <span className="text-[#8C8C8C]">Turnaround</span>
                      <p className="mt-1 font-medium text-[#1A1A1A] tabular-nums">3–10 days</p>
                    </div>
                    <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3">
                      <span className="text-[#8C8C8C]">Payment</span>
                      <p className="mt-1 font-medium text-[#1A1A1A]">QRIS upfront</p>
                    </div>
                    <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3">
                      <span className="text-[#8C8C8C]">Revisions</span>
                      <p className="mt-1 font-medium text-[#1A1A1A] tabular-nums">Max 3x / 24h</p>
                    </div>
                    <div className="rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-3">
                      <span className="text-[#8C8C8C]">Hours</span>
                      <p className="mt-1 font-medium text-[#1A1A1A] tabular-nums">
                        {config.contact.operatingHours}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => navigateTo('portfolio')}
                      className="underline decoration-[#1A1A1A]/50 underline-offset-4 hover:opacity-70"
                    >
                      ◇ view portfolio
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('pricelist')}
                      className="underline decoration-[#1A1A1A]/50 underline-offset-4 hover:opacity-70"
                    >
                      ◇ view pricelist
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('order')}
                      className="underline decoration-[#1A1A1A]/50 underline-offset-4 hover:opacity-70"
                    >
                      ◇ copy form order
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PORTFOLIO (READ-ONLY, NO AVAILABILITY STATUS) */}
            {activeTab === 'portfolio' && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-[#1A1A1A] sm:text-xl">Portfolio</h2>
                  <p className="mt-1 text-xs text-[#8C8C8C] sm:text-sm">
                    Read-only <span className="highlight-cream text-[#1A1A1A]">curated archive</span>{' '}
                    of selected wording, biography, and pinned pieces.
                  </p>
                </div>

                <hr className="border-t border-[#E5E5E5]" />

                {portfolio.length === 0 ? (
                  <div className="featured-pink-box p-6 text-center sm:p-8">
                    <p className="text-sm font-medium text-[#1A1A1A]">No portfolio works yet</p>
                    <p className="mt-1 text-xs text-[#8C8C8C]">
                      Curated showcase pieces will appear here once published.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-5">
                    {portfolio.map((item) => {
                      const hasFullText = Boolean(item.fullText?.trim());
                      const hasExcerpt = Boolean(item.excerpt?.trim());
                      return (
                        <motion.article
                          key={item.id}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                          className="group overflow-hidden rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] transition-colors hover:border-[#1A1A1A]/35"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedWork(item)}
                            className="flex w-full flex-col text-left"
                          >
                            <div className="relative w-full overflow-hidden border-b border-[#EAE8E4] bg-[#FAF8F5]">
                              <SafeImage
                                src={item.imageUrl}
                                alt={item.title}
                                className="block h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                              />
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[4px] border border-[#EAE8E4] bg-[#FFFFFF]/90 px-1.5 py-0.5 text-[10px] text-[#1A1A1A] opacity-0 transition-opacity group-hover:opacity-100"
                              >
                                <ZoomIn className="h-3 w-3" />
                                View
                              </span>
                            </div>

                            <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#8C8C8C]">
                                  <span>{item.category}</span>
                                  {item.characterCount > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">{item.characterCount} chars</span>
                                    </>
                                  )}
                                </div>
                                <h3 className="mt-1.5 text-base font-semibold text-[#1A1A1A]">
                                  {item.title}
                                </h3>
                                {hasExcerpt && (
                                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#666666]">
                                    {item.excerpt}
                                  </p>
                                )}
                              </div>

                              <span className="mt-3.5 inline-block text-xs font-medium text-[#1A1A1A] underline decoration-[#1A1A1A]/40 underline-offset-4">
                                {hasFullText ? '◇ Read full excerpt' : '◇ View full media'}
                              </span>
                            </div>
                          </button>
                        </motion.article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PRICELIST */}
            {activeTab === 'pricelist' && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-[#1A1A1A] sm:text-xl">Pricelist</h2>
                  <p className="mt-1 text-xs text-[#8C8C8C] sm:text-sm">
                    Rates organized by{' '}
                    <span className="highlight-cream text-[#1A1A1A]">character range</span>, format,
                    and bundle options.
                  </p>
                </div>

                <hr className="border-t border-[#E5E5E5]" />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
                  {config.pricelist.map((section) => (
                    <div
                      key={section.id}
                      className="flex flex-col justify-between rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-3.5 sm:p-5"
                    >
                      <div>
                        <h3 className="text-base font-semibold text-[#1A1A1A]">
                          ★ {section.title}
                        </h3>
                        {section.subtitle && (
                          <p className="mt-1 text-xs leading-relaxed text-[#8C8C8C]">
                            {section.subtitle}
                          </p>
                        )}

                        <div className="mt-4 divide-y divide-[#E5E5E5] border-t border-[#E5E5E5]">
                          {section.items.map((row) => (
                            <div
                              key={row.id}
                              className="flex items-baseline justify-between gap-3 py-2.5 text-xs"
                            >
                              <div>
                                <span className="font-medium text-[#1A1A1A]">{row.label}</span>
                                {row.detail && (
                                  <span className="ml-1.5 text-[#8C8C8C]">({row.detail})</span>
                                )}
                              </div>
                              <span className="font-mono font-medium text-[#1A1A1A] tabular-nums whitespace-nowrap shrink-0">
                                {row.price}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {section.note && (
                        <div className="featured-pink-box mt-4 p-3 text-xs leading-relaxed text-[#1A1A1A]">
                          ◇ {section.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: FORM ORDER (TAP-TO-COPY + SEND TO BENYA BUTTON) & INFORMATIONS (STATIC) */}
            {activeTab === 'order' && (
              <div className="space-y-4 sm:space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-[#1A1A1A] sm:text-xl">Form order</h2>
                    <p className="mt-1 text-xs text-[#8C8C8C] sm:text-sm">
                      Copy the format below, fill in your details, and send it directly to Benya.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={handleCopyFormOrder}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] border border-[#EAE8E4] bg-[#FDF0F4] px-3 py-2 text-xs font-medium text-[#1A1A1A] transition-colors hover:bg-[#F6EFD8] whitespace-nowrap sm:flex-initial sm:px-3.5"
                    >
                      {copiedForm ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedForm ? 'Copied to clipboard' : 'Tap to copy form'}
                    </motion.button>

                    <motion.a
                      href={config.contact.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      whileTap={{ scale: 0.97 }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[#1A1A1A] px-3 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] whitespace-nowrap sm:flex-initial sm:px-3.5"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send your form to Benya
                    </motion.a>
                  </div>
                </div>

                {/* Tap-to-Copy Form Box */}
                <motion.div
                  role="button"
                  tabIndex={0}
                  whileTap={{ scale: 0.995 }}
                  onClick={handleCopyFormOrder}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCopyFormOrder();
                    }
                  }}
                  aria-label="Tap to copy order form"
                  className={`cursor-pointer overflow-x-auto rounded-[8px] border p-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#1A1A1A] sm:p-5 ${
                    copiedForm
                      ? 'border-[#1A1A1A]/30 bg-[#F6EFD8]/70'
                      : 'border-[#EAE8E4] bg-[#FAF8F5] hover:border-[#1A1A1A]/30'
                  }`}
                >
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#1A1A1A]">
                    {config.formOrderTemplate}
                  </pre>
                </motion.div>

                <hr className="border-t border-[#E5E5E5]" />

                {/* Static Informations (Explicitly NOT tap-to-copy) */}
                <div className="featured-pink-box p-3.5 select-text sm:p-5">
                  <p className="text-sm font-semibold text-[#1A1A1A]">▼ Informations</p>
                  <p className="mt-1 text-xs text-[#8C8C8C]">
                    Inrush fee schedule and standard turnaround details.
                  </p>

                  <div className="mt-4 divide-y divide-[#EAE8E4] rounded-[6px] border-t border-[#EAE8E4] bg-[#FFFFFF]/70 px-3">
                    {config.inrushTiers.map((tier) => (
                      <div
                        key={tier.duration}
                        className="flex items-center justify-between py-2.5 text-xs"
                      >
                        <span className="text-[#1A1A1A]">{tier.duration}</span>
                        <span className="font-mono font-medium text-[#1A1A1A] tabular-nums">
                          {tier.fee}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-[#1A1A1A]">
                    {config.inrushNotes.map((note, idx) => (
                      <p key={idx}>◇ {note}</p>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: TERMS AND CONDITIONS (BILINGUAL ID / EN) */}
            {activeTab === 'terms' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#1A1A1A]">
                      Terms and conditions
                    </h2>
                    <p className="mt-1 text-sm text-[#8C8C8C]">
                      Please review all terms carefully prior to payment.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1 self-start rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] p-1">
                    <button
                      type="button"
                      onClick={() => setTermsLang('id')}
                      className={`rounded px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                        termsLang === 'id'
                          ? 'bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                          : 'text-[#8C8C8C] hover:text-[#1A1A1A]'
                      }`}
                    >
                      Bahasa Indonesia
                    </button>
                    <button
                      type="button"
                      onClick={() => setTermsLang('en')}
                      className={`rounded px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                        termsLang === 'en'
                          ? 'bg-[#FDF0F4] font-semibold text-[#1A1A1A]'
                          : 'text-[#8C8C8C] hover:text-[#1A1A1A]'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                <hr className="border-t border-[#E5E5E5]" />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={termsLang}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="divide-y divide-[#E5E5E5]"
                  >
                    {activeTerms.map((clause, index) => (
                      <div key={index} className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-12">
                        <div className="font-mono text-xs font-semibold text-[#8C8C8C] tabular-nums sm:col-span-1">
                          {String(index + 1).padStart(2, '0')}.
                        </div>
                        <p className="text-sm leading-relaxed text-[#1A1A1A] sm:col-span-11">
                          {clause}
                        </p>
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}

            {/* TAB 6: FAQ */}
            {activeTab === 'faq' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#1A1A1A]">
                    Frequently asked questions
                  </h2>
                  <p className="mt-1 text-sm text-[#8C8C8C]">
                    Answers on form order usage, QRIS verification, turnaround, and revisions.
                  </p>
                </div>

                <hr className="border-t border-[#E5E5E5]" />

                <div className="divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
                  {config.faq.map((entry) => {
                    const isOpen = openFaqId === entry.id;
                    return (
                      <div key={entry.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqId(isOpen ? null : entry.id)}
                          className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F5]/60"
                        >
                          <span className="text-sm font-medium text-[#1A1A1A]">
                            ◇ {entry.question}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#8C8C8C] transition-transform duration-150 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                              className="featured-pink-box mb-3.5 px-4 py-3 text-xs leading-relaxed text-[#1A1A1A]"
                            >
                              {entry.answer}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </RetroBrowserFrame>

      {/* Portfolio Lightbox Modal */}
      <AnimatePresence>
        {selectedWork && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/45 p-4 backdrop-blur-xs"
            onClick={() => setSelectedWork(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="carrd-window max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-[#FFFFFF] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#8C8C8C]">
                    <span>{selectedWork.category}</span>
                    {selectedWork.characterCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{selectedWork.characterCount} characters</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-2 text-xl font-bold text-[#1A1A1A]">{selectedWork.title}</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedWork(null)}
                  aria-label="Close preview"
                  className="rounded border border-[#EAE8E4] p-1.5 text-[#1A1A1A] hover:bg-[#FAF8F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 w-full overflow-hidden rounded-[8px] border border-[#EAE8E4] bg-[#FAF8F5]">
                <button
                  type="button"
                  onClick={() =>
                    setZoomedImage({ src: selectedWork.imageUrl, alt: selectedWork.title })
                  }
                  aria-label="Enlarge portfolio image"
                  title="Click to zoom image"
                  className="group relative block w-full cursor-zoom-in text-left"
                >
                  <SafeImage
                    src={selectedWork.imageUrl}
                    alt={selectedWork.title}
                    className="mx-auto block h-auto w-full object-contain"
                  />
                  <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-[5px] border border-[#EAE8E4] bg-[#FFFFFF]/92 px-2 py-1 text-[11px] font-medium text-[#1A1A1A] shadow-xs transition-opacity group-hover:opacity-100 sm:opacity-85">
                    <ZoomIn className="h-3 w-3" />
                    Tap to enlarge
                  </span>
                </button>
              </div>

              {selectedWork.fullText?.trim() ? (
                <div className="mt-5 border-t border-[#E5E5E5] pt-4">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1A1A1A]">
                    {selectedWork.fullText}
                  </p>
                </div>
              ) : selectedWork.excerpt?.trim() ? (
                <div className="mt-5 border-t border-[#E5E5E5] pt-4">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1A1A1A]">
                    {selectedWork.excerpt}
                  </p>
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5E5] pt-4">
                <span className="text-xs text-[#8C8C8C]">
                  Read-only archive · Plagiarism strictly prohibited
                </span>
                <a
                  href={config.contact.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="featured-pink-box px-3.5 py-2 text-xs font-medium text-[#1A1A1A] underline underline-offset-4 hover:bg-[#F6EFD8]"
                >
                  ◇ {config.contact.callLabel}
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Image Zoom Lightbox */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setZoomedImage(null)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1A1A1A]/85 p-3 backdrop-blur-xs sm:p-6"
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              aria-label="Close zoomed image"
              className="fixed top-4 right-4 z-[61] rounded-full border border-[#EAE8E4]/30 bg-[#FFFFFF] p-2 text-[#1A1A1A] shadow-md transition-colors hover:bg-[#FAF8F5]"
            >
              <X className="h-4 w-4" />
            </button>
            <motion.img
              src={zoomedImage.src}
              alt={zoomedImage.alt}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92vh] max-w-[96vw] rounded-[6px] bg-[#FAF8F5] object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
