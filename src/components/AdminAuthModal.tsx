import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
}) => {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [supabaseEnabled, setSupabaseEnabled] = useState(false);

  const [step, setStep] = useState<'bootstrap' | 'step1' | 'step2'>('step1');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [preAuthToken, setPreAuthToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setPin('');
    setLoadingStatus(true);
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data) => {
        setNeedsBootstrap(Boolean(data.needsBootstrap));
        setSupabaseEnabled(Boolean(data.supabaseAuthEnabled));
        setStep(data.needsBootstrap ? 'bootstrap' : 'step1');
      })
      .catch(() => {
        setError('Unable to check studio authentication status.');
      })
      .finally(() => setLoadingStatus(false));
  }, [isOpen]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Setup failed.');

      const s1 = await fetch('/api/auth/login-step1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const s1Data = await s1.json();
      if (!s1.ok) throw new Error(s1Data.error);

      const s2 = await fetch('/api/auth/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preAuthToken: s1Data.preAuthToken, pin }),
      });
      const s2Data = await s2.json();
      if (!s2.ok) throw new Error(s2Data.error);

      onAuthenticated(s2Data.sessionToken);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login-step1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid credentials.');
      setPreAuthToken(data.preAuthToken);
      setStep('step2');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preAuthToken, pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Incorrect 6-digit PIN.');
      onAuthenticated(data.sessionToken);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/40 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="carrd-window w-full max-w-md overflow-hidden bg-[#FFFFFF] text-[#1A1A1A]"
            onClick={(e) => e.stopPropagation()}
          >
        {/* Mini Retro Bar */}
        <div className="flex items-center justify-between border-b border-[#EAE8E4] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#1A1A1A]">
            <img
              src="/assets/aistudio/public_icon_5ecb5890.png"
              alt=""
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 bg-transparent object-contain"
            />
            <span>ilenior studio gate</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-[#8C8C8C] hover:bg-[#FAF8F5] hover:text-[#1A1A1A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="h-4 bg-[#E5E5E5]" />

        <div className="p-6">
          <p className="text-xs text-[#8C8C8C]">
            {supabaseEnabled ? 'Supabase Auth + 6-Digit PIN' : 'Two-step admin verification'}
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#1A1A1A]">
            {step === 'bootstrap'
              ? 'Initialize admin access'
              : step === 'step1'
                ? 'Benya studio sign in'
                : 'Enter 6-digit security PIN'}
          </h2>

          {loadingStatus ? (
            <div className="py-10 text-center text-sm text-[#8C8C8C]">Checking studio gate...</div>
          ) : (
            <>
              {error && (
                <div className="featured-pink-box mt-4 border border-[#F4DCE4] px-3.5 py-2.5 text-xs text-[#1A1A1A]">
                  ◇ {error}
                </div>
              )}

              <AnimatePresence mode="wait">
                {step === 'bootstrap' && needsBootstrap && (
                  <motion.form
                    key="bootstrap"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    onSubmit={handleBootstrap}
                    className="mt-4 space-y-4"
                  >
                  <p className="text-xs leading-relaxed text-[#8C8C8C]">
                    No admin secrets are set yet. Claim your studio email, password, and 6-digit
                    PIN once to secure Benya&apos;s workspace.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">Admin email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="benya@ilenior.studio"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#1A1A1A]/40 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#1A1A1A]/40 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">
                      6-digit security PIN
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 font-mono text-sm tracking-[0.35em] text-[#1A1A1A] focus:border-[#1A1A1A]/40 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {submitting ? 'Securing studio...' : 'Claim & open studio'}
                  </button>
                  </motion.form>
                )}

                {step === 'step1' && (
                  <motion.form
                    key="step1"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    onSubmit={handleStep1}
                    className="mt-4 space-y-4"
                  >
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Admin email"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#1A1A1A]/40 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1A1A1A] focus:border-[#1A1A1A]/40 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {submitting ? 'Verifying...' : 'Continue to PIN verification'}
                  </button>
                  </motion.form>
                )}

                {step === 'step2' && (
                  <motion.form
                    key="step2"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    onSubmit={handleStep2}
                    className="mt-4 space-y-4"
                  >
                  <p className="text-xs text-[#8C8C8C]">
                    Step 1 verified for <span className="font-medium text-[#1A1A1A]">{email}</span>
                    . Enter your 6-digit PIN to unlock the workspace.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#1A1A1A]">6-digit PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      autoFocus
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="mt-1.5 w-full rounded-[6px] border border-[#EAE8E4] bg-[#FAF8F5] px-3 py-2.5 text-center font-mono text-lg tracking-[0.45em] text-[#1A1A1A] focus:border-[#1A1A1A]/40 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('step1')}
                      className="rounded-[6px] border border-[#EAE8E4] px-4 py-2.5 text-xs font-medium text-[#8C8C8C] hover:bg-[#FAF8F5] hover:text-[#1A1A1A]"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || pin.length !== 6}
                      className="flex flex-1 items-center justify-center gap-2 rounded-[6px] bg-[#1A1A1A] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#333333] disabled:opacity-60"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {submitting ? 'Verifying PIN...' : 'Unlock studio'}
                    </button>
                  </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
