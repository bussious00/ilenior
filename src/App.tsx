/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  DEFAULT_PORTFOLIO,
  DEFAULT_STOREFRONT_CONFIG,
  type PortfolioItem,
  type StorefrontConfig,
  type StorefrontResponse,
} from './types/store';
import { BuyerDashboard } from './components/BuyerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminAuthModal } from './components/AdminAuthModal';
import { StealthSwitcher } from './components/StealthSwitcher';

export default function App() {
  const [config, setConfig] = useState<StorefrontConfig>(DEFAULT_STOREFRONT_CONFIG);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>(DEFAULT_PORTFOLIO);
  const [syncMode, setSyncMode] = useState<'supabase' | 'express-local'>('express-local');
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);

  const [mode, setMode] = useState<'buyer' | 'admin'>('buyer');
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const fetchStorefront = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront');
      if (!res.ok) return;
      const data = (await res.json()) as StorefrontResponse;
      if (data.config) setConfig(data.config);
      if (Array.isArray(data.portfolio)) setPortfolio(data.portfolio);
      if (data.syncMode) setSyncMode(data.syncMode);
      setSupabaseConfigured(Boolean(data.supabaseConfigured));
    } catch {
      // Keep default fallback storefront loaded
    }
  }, []);

  useEffect(() => {
    fetchStorefront();
  }, [fetchStorefront]);

  const handleStealthTrigger = () => {
    if (mode === 'admin') {
      setMode('buyer');
      return;
    }
    if (sessionToken) {
      setMode('admin');
    } else {
      setAuthModalOpen(true);
    }
  };

  const handleAuthenticated = (token: string) => {
    setSessionToken(token);
    setAuthModalOpen(false);
    setMode('admin');
  };

  const handleLogout = async () => {
    if (sessionToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      }).catch(() => {});
    }
    setSessionToken(null);
    setMode('buyer');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#FAF8F5]">
        {mode === 'admin' && sessionToken ? (
          <AdminDashboard
            sessionToken={sessionToken}
            config={config}
            portfolio={portfolio}
            syncMode={syncMode}
            supabaseConfigured={supabaseConfigured}
            onRefreshStorefront={fetchStorefront}
            onSwitchToBuyer={() => setMode('buyer')}
            onLogout={handleLogout}
          />
        ) : (
          <BuyerDashboard config={config} portfolio={portfolio} onRefresh={fetchStorefront} />
        )}

        {/* Fixed Bottom-Left Switcher (#FFF2F2) */}
        <StealthSwitcher onTrigger={handleStealthTrigger} />

        <AdminAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    </MotionConfig>
  );
}
