import React, { useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { PortfolioItem, StorefrontConfig } from '../types/store';
import { WordingWorkspace } from './WordingWorkspace';
import { StoreCmsPanel } from './StoreCmsPanel';
import { RetroBrowserFrame, type BrowserTabOption } from './RetroBrowserFrame';

interface AdminDashboardProps {
  sessionToken: string;
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  syncMode: 'supabase' | 'express-local';
  supabaseConfigured: boolean;
  onRefreshStorefront: () => Promise<void>;
  onSwitchToBuyer: () => void;
  onLogout: () => void;
}

const ADMIN_TABS: BrowserTabOption[] = [
  { id: 'wording', label: 'Proses wording' },
  { id: 'cms', label: 'Edit dashboard store' },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  sessionToken,
  config,
  portfolio,
  syncMode,
  supabaseConfigured,
  onRefreshStorefront,
  onSwitchToBuyer,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'wording' | 'cms'>('wording');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefreshStorefront().catch(() => {});
    setTimeout(() => setRefreshing(false), 400);
  };

  return (
    <RetroBrowserFrame
      title="ilenior studio"
      maxWidthClass="max-w-6xl"
      tabs={ADMIN_TABS}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as 'wording' | 'cms')}
      canGoBack={activeTab === 'cms'}
      canGoForward={activeTab === 'wording'}
      onBack={() => setActiveTab('wording')}
      onForward={() => setActiveTab('cms')}
      onPlusAction={() => setActiveTab('wording')}
      onDownloadAction={() => setActiveTab('cms')}
      onRefresh={handleRefresh}
      onCloseAction={onSwitchToBuyer}
      refreshing={refreshing}
      footerText="( ilenior admin studio — synced workspace )"
      rightBadgeSlot={
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onSwitchToBuyer}
            className="inline-flex items-center gap-1 rounded-[5px] border border-[#EAE8E4] bg-[#FAF8F5] px-2 py-1 text-[11px] text-[#1A1A1A] transition-colors hover:bg-[#FDF0F4] whitespace-nowrap shrink-0 sm:px-2.5 sm:text-xs"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Buyer view</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 rounded-[5px] bg-[#FDF0F4] px-2 py-1 text-[11px] font-medium text-[#1A1A1A] transition-colors hover:bg-[#F6EFD8] whitespace-nowrap shrink-0 sm:px-2.5 sm:text-xs"
          >
            <LogOut className="h-3 w-3" />
            <span>Lock</span>
          </button>
        </div>
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'wording' ? (
            <WordingWorkspace sessionToken={sessionToken} />
          ) : (
            <StoreCmsPanel
              sessionToken={sessionToken}
              config={config}
              portfolio={portfolio}
              syncMode={syncMode}
              supabaseConfigured={supabaseConfigured}
              onRefreshStorefront={onRefreshStorefront}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </RetroBrowserFrame>
  );
};
