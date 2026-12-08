import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Menu,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';

export interface BrowserTabOption {
  id: string;
  label: string;
}

interface RetroBrowserFrameProps {
  title: string;
  maxWidthClass?: string;
  tabs?: BrowserTabOption[];
  activeTab?: string;
  onSelectTab?: (id: string) => void;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onBack?: () => void;
  onForward?: () => void;
  onPlusAction?: () => void;
  onDownloadAction?: () => void;
  onRefresh?: () => void;
  onCloseAction?: () => void;
  refreshing?: boolean;
  rightBadgeSlot?: React.ReactNode;
  footerText?: string;
  children: React.ReactNode;
}

export const RetroBrowserFrame: React.FC<RetroBrowserFrameProps> = ({
  title,
  maxWidthClass = 'max-w-[840px]',
  tabs,
  activeTab,
  onSelectTab,
  canGoBack = false,
  canGoForward = false,
  onBack,
  onForward,
  onPlusAction,
  onDownloadAction,
  onRefresh,
  onCloseAction,
  refreshing = false,
  rightBadgeSlot,
  footerText = '( ilenior wording studio )',
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FAF8F5] px-2 pt-3 pb-14 sm:px-6 sm:py-12">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`carrd-window mx-auto w-full overflow-hidden ${maxWidthClass}`}
      >
        {/* Top Retro Browser Bar */}
        <div className="relative flex items-center justify-between gap-1.5 border-b border-[#EAE8E4] bg-[#FFFFFF] px-2.5 py-2 sm:gap-3 sm:px-5 sm:py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="Menu"
              aria-label="Toggle section menu"
              className="shrink-0 rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5]"
            >
              <Menu className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            <button
              type="button"
              onClick={onBack}
              disabled={!canGoBack}
              title="Back"
              aria-label="Back"
              className={`shrink-0 rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5] disabled:opacity-30 ${
                rightBadgeSlot ? 'hidden sm:inline-flex' : 'inline-flex'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            <button
              type="button"
              onClick={onForward}
              disabled={!canGoForward}
              title="Forward"
              aria-label="Forward"
              className={`shrink-0 rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5] disabled:opacity-30 ${
                rightBadgeSlot ? 'hidden sm:inline-flex' : 'inline-flex'
              }`}
            >
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            <button
              type="button"
              onClick={onPlusAction}
              title="Quick action"
              aria-label="Quick action"
              className={`shrink-0 rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5] ${
                rightBadgeSlot ? 'hidden sm:inline-flex' : 'inline-flex'
              }`}
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            <button
              type="button"
              onClick={onCloseAction}
              className="ml-0.5 flex min-w-0 items-center gap-1 text-xs font-medium text-[#1A1A1A] transition-opacity duration-150 hover:opacity-75 sm:ml-1 sm:gap-1.5 sm:text-sm"
            >
              <img
                src="/assets/aistudio/public_icon_5ecb5890.png"
                alt=""
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 bg-transparent object-contain"
              />
              <span className="truncate">{title}</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
            {rightBadgeSlot}

            <button
              type="button"
              onClick={onDownloadAction}
              title="Jump to details"
              aria-label="Jump to details"
              className="rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5]"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            <button
              type="button"
              onClick={onRefresh}
              title="Refresh data"
              aria-label="Refresh data"
              className="rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5]"
            >
              <RotateCw className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onCloseAction}
              title="Home"
              aria-label="Return home"
              className="rounded p-1 text-[#1A1A1A] transition-colors duration-150 hover:bg-[#FAF8F5]"
            >
              <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          {/* Dropdown Menu triggered by ≡ */}
          <AnimatePresence>
            {menuOpen && tabs && onSelectTab && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-full left-3 z-30 mt-1.5 w-52 rounded-[8px] border border-[#EAE8E4] bg-[#FFFFFF] p-1.5 shadow-lg"
              >
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(tab.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded px-3 py-2 text-left text-xs transition-colors duration-150 ${
                      activeTab === tab.id
                        ? 'bg-[#FDF0F4] font-medium text-[#1A1A1A]'
                        : 'text-[#1A1A1A] hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {activeTab === tab.id && (
                      <img
                        src="/assets/aistudio/public_icon_5ecb5890.png"
                        alt=""
                        aria-hidden="true"
                        className="h-3 w-3 shrink-0 bg-transparent object-contain"
                      />
                    )}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Light Grey Strip Banner + Overlapping Transparent Star Icon */}
        <div className="relative h-11 w-full bg-[#E5E5E5] sm:h-16">
          <motion.img
            src="/assets/aistudio/public_icon_5ecb5890.png"
            alt=""
            aria-hidden="true"
            initial={{ rotate: -8, scale: 0.94 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute -bottom-4 left-4 h-10 w-10 select-none bg-transparent object-contain sm:-bottom-5 sm:left-8 sm:h-14 sm:w-14"
          />
        </div>

        {/* Clean Tab Bar inside the Window */}
        {tabs && onSelectTab && (
          <div className="border-b border-[#E5E5E5] bg-[#FFFFFF] px-3 pt-6 pb-2 sm:px-8 sm:pt-7 sm:pb-3">
            <nav
              aria-label="Window sections"
              className="no-scrollbar flex flex-nowrap items-center gap-1 overflow-x-auto sm:flex-wrap sm:gap-2 sm:overflow-visible"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs sm:px-3 sm:text-[13px] transition-all duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#FDF0F4] font-semibold text-[#1A1A1A] underline decoration-[#1A1A1A]/40 underline-offset-4'
                        : 'text-[#8C8C8C] hover:bg-[#FAF8F5] hover:text-[#1A1A1A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Main Window Content */}
        <div className={`px-3.5 py-4 sm:px-9 sm:py-8 ${!tabs ? 'pt-7 sm:pt-9' : ''}`}>{children}</div>

        {/* Centered Muted Grey Footer */}
        <div className="border-t border-[#E5E5E5] px-4 py-4 text-center sm:px-6 sm:py-5">
          <p className="text-xs text-[#8C8C8C]">{footerText}</p>
        </div>
      </motion.div>
    </div>
  );
};
