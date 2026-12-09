'use client';

import { useState } from 'react';
import { Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { BotAvatar } from './BotAvatar';

interface AuthGateProps {
  mode: 'env' | 'claimed' | 'unclaimed';
  onAuthenticated: () => void;
}

export function AuthGate({ mode, onAuthenticated }: AuthGateProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSetupMode = mode === 'unclaimed';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError('Enter a password to continue.');
      return;
    }
    if (isSetupMode) {
      if (password.length < 6) {
        setError('Use at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'HermesCompanion',
        },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated();
    } catch {
      setError('Could not reach the server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center px-5 py-8 pt-safe pb-safe bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
      <div className="w-full max-w-[380px] rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <BotAvatar
            name="Hermes"
            color="#3478F6"
            shape="circle"
            size="xl"
            className="mb-3"
          />
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {isSetupMode ? 'Set Workspace Password' : 'Hermes Companion'}
          </h1>
          <p className="mt-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            {isSetupMode
              ? 'No APP_PASSWORD env var is set. Claim an initial password to lock this instance.'
              : 'Enter your workspace password to connect to your Hermes Agent gateway.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="relative flex items-center">
            <Lock className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSetupMode ? 'Choose password (min 6 chars)' : 'Workspace password'}
              aria-label="Workspace password"
              autoComplete={isSetupMode ? 'new-password' : 'current-password'}
              autoFocus
              className="w-full h-11 pl-10 pr-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[16px] md:text-[14px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-2 focus:ring-light-primary-container"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 w-8 h-8 inline-flex items-center justify-center rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {isSetupMode && (
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                aria-label="Confirm password"
                autoComplete="new-password"
                className="w-full h-11 pl-10 pr-4 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[16px] md:text-[14px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-2 focus:ring-light-primary-container"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-[12px] text-light-error dark:text-red-400 text-center px-2"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 w-full h-11 rounded-full user-bubble-blue bg-light-primary-container text-white font-title text-title-md inline-flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition-transform"
          >
            <span>{submitting ? 'Verifying...' : isSetupMode ? 'Set Password & Enter' : 'Sign in'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </main>
  );
}
