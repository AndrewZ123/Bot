'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  LogOut,
  RefreshCw,
  Server,
  Settings,
  X,
} from 'lucide-react';
import type { GatewayBootstrapData } from '@/lib/types';

export type ThemePreference = 'system' | 'light' | 'dark';

interface SettingsModalProps {
  open: boolean;
  bootstrap: GatewayBootstrapData | null;
  theme: ThemePreference;
  sendWithCmdEnter: boolean;
  spellCheck: boolean;
  selectedModel: string;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onThemeChange: (next: ThemePreference) => void;
  onSendModeChange: (next: boolean) => void;
  onSpellCheckChange: (next: boolean) => void;
  onModelChange: (next: string) => void;
  onInstallPwa: () => void;
  onReconnect: () => void;
  onLogout: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  bootstrap,
  theme,
  sendWithCmdEnter,
  spellCheck,
  selectedModel,
  isInstallable,
  isInstalled,
  isIOS,
  onThemeChange,
  onSendModeChange,
  onSpellCheckChange,
  onModelChange,
  onInstallPwa,
  onReconnect,
  onLogout,
  onClose,
}: SettingsModalProps) {
  const [section, setSection] = useState<'general' | 'gateway'>('general');

  if (!open) return null;

  const health = bootstrap?.health;
  const models = bootstrap?.models || [];
  const caps = bootstrap?.capabilities;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col md:flex-row w-full max-w-[780px] max-h-[85dvh] md:h-[560px] rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl overflow-hidden"
      >
        {/* Left Nav */}
        <aside className="w-full md:w-48 bg-light-surface dark:bg-dark-surface border-b md:border-b-0 md:border-r border-light-outline-variant dark:border-dark-outline-variant p-3 flex md:flex-col justify-between gap-2 shrink-0">
          <nav aria-label="Settings sections" className="flex md:flex-col gap-1">
            <button
              type="button"
              onClick={() => setSection('general')}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-DEFAULT font-title text-title-sm transition-colors ${
                section === 'general'
                  ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>General</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('gateway')}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-DEFAULT font-title text-title-sm transition-colors ${
                section === 'gateway'
                  ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <Server className="w-4 h-4" />
              <span>Gateway</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="hidden md:inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
          >
            <LogOut className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
            <span>Sign out</span>
          </button>
        </aside>

        {/* Right Content */}
        <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar p-5 md:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2
              id="settings-modal-title"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              {section === 'general' ? 'General' : 'Hermes Gateway'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>

          {section === 'general' ? (
            <div className="flex flex-col gap-5">
              {/* Appearance & Composer */}
              <section className="flex flex-col gap-2">
                <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Appearance & Input
                </h3>
                <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      Theme
                    </span>
                    <select
                      aria-label="Theme"
                      value={theme}
                      onChange={(e) => onThemeChange(e.target.value as ThemePreference)}
                      className="px-2.5 py-1 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      <option value="system">Follow system</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      Check spelling while typing
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={spellCheck}
                      onClick={() => onSpellCheckChange(!spellCheck)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                        spellCheck
                          ? 'bg-light-primary-container'
                          : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform ${
                          spellCheck ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-4 py-3 gap-4">
                    <div>
                      <div className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        Send with Cmd / Ctrl + Enter
                      </div>
                      <div className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        When enabled, Enter inserts a new line.
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sendWithCmdEnter}
                      onClick={() => onSendModeChange(!sendWithCmdEnter)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                        sendWithCmdEnter
                          ? 'bg-light-primary-container'
                          : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform ${
                          sendWithCmdEnter ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </section>

              {/* PWA Install */}
              <section className="flex flex-col gap-2">
                <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Install App
                </h3>
                <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {isInstalled
                        ? 'Installed as standalone app'
                        : isIOS
                          ? 'Add to iPhone Home Screen'
                          : 'Install Hermes Companion'}
                    </div>
                    <p className="mt-0.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {isInstalled
                        ? 'Running in full-screen standalone mode.'
                        : isIOS
                          ? 'In Safari, tap Share then Add to Home Screen.'
                          : 'Use your browser install button or click Install when prompted.'}
                    </p>
                  </div>
                  {isInstallable && !isInstalled && (
                    <button
                      type="button"
                      onClick={onInstallPwa}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-primary-container text-white font-label text-label-md hover:bg-light-primary shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Install</span>
                    </button>
                  )}
                </div>
              </section>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Connection Status */}
              <section className="flex flex-col gap-2">
                <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Server Proxy Connection
                </h3>
                <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          health?.ok ? 'bg-traffic-green' : 'bg-light-error'
                        }`}
                      />
                      <span>
                        {health?.ok ? 'Connected' : health?.status || 'Disconnected'}
                      </span>
                      {health?.version && (
                        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          · {health.version}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {health?.gatewayHost
                        ? `Host: ${health.gatewayHost}`
                        : health?.error || 'Configured via HERMES_GATEWAY_URL'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onReconnect}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                </div>
              </section>

              {/* Model Override */}
              {models.length > 0 && (
                <section className="flex flex-col gap-2">
                  <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Model Selection
                  </h3>
                  <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      <Cpu className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                      <span>Active model</span>
                    </span>
                    <select
                      aria-label="Active model"
                      value={selectedModel}
                      onChange={(e) => onModelChange(e.target.value)}
                      className="max-w-[220px] px-2.5 py-1 rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      <option value="">Agent default</option>
                      {models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </section>
              )}

              {/* Capabilities */}
              {caps && (
                <section className="flex flex-col gap-2">
                  <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Gateway Capabilities
                  </h3>
                  <div className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {(
                      [
                        ['Sessions & history', caps.sessions],
                        ['Tool approvals', caps.approvals],
                        ['Scheduled routines', caps.jobs],
                        ['Skills directory', caps.skills],
                        ['Image attachments', caps.attachments],
                      ] as Array<[string, boolean]>
                    ).map(([label, enabled]) => (
                      <div key={label} className="flex items-center justify-between px-4 py-2.5">
                        <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          {label}
                        </span>
                        <span className="inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${
                              enabled ? 'text-traffic-green' : 'opacity-30'
                            }`}
                          />
                          <span>{enabled ? 'Enabled' : 'Not exposed'}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
