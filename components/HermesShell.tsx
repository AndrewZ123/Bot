'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, PanelRight, Share, WifiOff } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { usePWAInstall } from '@/hooks/use-pwa-install';
import type {
  AuthSessionState,
  BotStateData,
  ChatAttachment,
  ChatMessage,
  GatewayBootstrapData,
  HermesJob,
  PendingApproval,
} from '@/lib/types';
import { AuthGate } from './AuthGate';
import { BotAvatar } from './BotAvatar';
import { ChatThread } from './ChatThread';
import { Composer } from './Composer';
import { DesktopSidebar } from './DesktopSidebar';
import { InspectorPanel } from './InspectorPanel';
import { MobileViews } from './MobileViews';
import { SettingsModal, type ThemePreference } from './SettingsModal';

export function HermesShell() {
  const isMobile = useIsMobile();
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [auth, setAuth] = useState<AuthSessionState | null>(null);
  const [bootstrap, setBootstrap] = useState<GatewayBootstrapData | null>(null);
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [botState, setBotState] = useState<BotStateData | null>(null);
  const [loadingState, setLoadingState] = useState(false);

  const [activeSessionByBot, setActiveSessionByBot] = useState<Record<string, string | null>>({});
  const [messagesByThread, setMessagesByThread] = useState<Record<string, ChatMessage[]>>({});
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [streamingBotId, setStreamingBotId] = useState<string | null>(null);
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [liveApprovals, setLiveApprovals] = useState<PendingApproval[]>([]);

  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // User preferences in localStorage
  const [theme, setTheme] = useState<ThemePreference>('system');
  const [sendWithCmdEnter, setSendWithCmdEnter] = useState(false);
  const [spellCheck, setSpellCheck] = useState(true);
  const [selectedModel, setSelectedModel] = useState('');

  const streamAbortRef = useRef<AbortController | null>(null);

  // Load saved preferences after hydration
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const t = localStorage.getItem('hermes_theme') as ThemePreference | null;
        if (t === 'system' || t === 'light' || t === 'dark') setTheme(t);
        const cmd = localStorage.getItem('hermes_cmd_enter');
        if (cmd === 'true') setSendWithCmdEnter(true);
        const sc = localStorage.getItem('hermes_spellcheck');
        if (sc === 'false') setSpellCheck(false);
        const mod = localStorage.getItem('hermes_model');
        if (mod) setSelectedModel(mod);
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Sync Tailwind dark class
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldDark = theme === 'dark' || (theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', shouldDark);
    };
    applyTheme();
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener('change', applyTheme);
    return () => mql.removeEventListener('change', applyTheme);
  }, [theme]);

  const handleThemeChange = (next: ThemePreference) => {
    setTheme(next);
    try {
      localStorage.setItem('hermes_theme', next);
    } catch {
      // Ignore
    }
  };

  const handleSendModeChange = (next: boolean) => {
    setSendWithCmdEnter(next);
    try {
      localStorage.setItem('hermes_cmd_enter', String(next));
    } catch {
      // Ignore
    }
  };

  const handleSpellCheckChange = (next: boolean) => {
    setSpellCheck(next);
    try {
      localStorage.setItem('hermes_spellcheck', String(next));
    } catch {
      // Ignore
    }
  };

  const handleModelChange = (next: string) => {
    setSelectedModel(next);
    try {
      localStorage.setItem('hermes_model', next);
    } catch {
      // Ignore
    }
  };

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      const data = (await res.json()) as AuthSessionState;
      setAuth(data);
    } catch {
      setAuth({ authenticated: false, mode: 'env' });
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => res.json() as Promise<AuthSessionState>)
      .then((data) => {
        if (active) setAuth(data);
      })
      .catch(() => {
        if (active) setAuth({ authenticated: false, mode: 'env' });
      });
    return () => {
      active = false;
    };
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/hermes/bootstrap', { cache: 'no-store' });
      if (res.status === 401) {
        await checkSession();
        return;
      }
      const data = (await res.json()) as GatewayBootstrapData;
      setBootstrap(data);
      setSelectedBotId((prev) => {
        if (prev && data.bots.some((b) => b.id === prev)) return prev;
        const def = data.bots.find((b) => b.isDefault) || data.bots[0];
        return def?.id ?? null;
      });
    } catch {
      setBootstrap({
        health: {
          ok: false,
          configured: true,
          status: 'unreachable',
          error: 'Could not reach server.',
        },
        bots: [],
        models: [],
        capabilities: {
          approvals: false,
          jobs: false,
          skills: false,
          sessions: false,
          attachments: true,
          stopRun: true,
        },
      });
    }
  }, [checkSession]);

  useEffect(() => {
    if (!auth?.authenticated) return;
    let active = true;
    fetch('/api/hermes/bootstrap', { cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 401) {
          if (active) await checkSession();
          return null;
        }
        return (await res.json()) as GatewayBootstrapData;
      })
      .then((data) => {
        if (!active || !data) return;
        setBootstrap(data);
        setSelectedBotId((prev) => {
          if (prev && data.bots.some((b) => b.id === prev)) return prev;
          const def = data.bots.find((b) => b.isDefault) || data.bots[0];
          return def?.id ?? null;
        });
      })
      .catch(() => {
        if (active) {
          setBootstrap({
            health: {
              ok: false,
              configured: true,
              status: 'unreachable',
              error: 'Could not reach server.',
            },
            bots: [],
            models: [],
            capabilities: {
              approvals: false,
              jobs: false,
              skills: false,
              sessions: false,
              attachments: true,
              stopRun: true,
            },
          });
        }
      });
    return () => {
      active = false;
    };
  }, [auth?.authenticated, checkSession]);

  // Auto-reconnect when gateway is unreachable and browser is online
  useEffect(() => {
    if (!auth?.authenticated || !isOnline) return;
    if (!bootstrap || bootstrap.health.ok || bootstrap.health.status === 'unconfigured') return;
    const timer = setInterval(() => {
      void loadBootstrap();
    }, 10000);
    return () => clearInterval(timer);
  }, [auth?.authenticated, isOnline, bootstrap, loadBootstrap]);

  const loadSessionHistory = useCallback(
    async (botId: string, sessionId: string) => {
      const key = `${botId}:${sessionId}`;
      setLoadingMessages(true);
      try {
        const res = await fetch(
          `/api/hermes/sessions/${encodeURIComponent(sessionId)}/messages?botId=${encodeURIComponent(botId)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = (await res.json()) as { messages?: ChatMessage[] };
          setMessagesByThread((prev) => ({
            ...prev,
            [key]: data.messages || [],
          }));
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    []
  );

  const loadBotState = useCallback(
    async (botId: string) => {
      setLoadingState(true);
      try {
        const res = await fetch(
          `/api/hermes/bot-state?botId=${encodeURIComponent(botId)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = (await res.json()) as BotStateData;
        setBotState(data);
        setActiveSessionByBot((prev) => {
          const existing = prev[botId];
          if (existing !== undefined) return prev;
          const firstId = data.sessions[0]?.id ?? null;
          if (firstId) {
            void loadSessionHistory(botId, firstId);
          }
          return { ...prev, [botId]: firstId };
        });
      } finally {
        setLoadingState(false);
      }
    },
    [loadSessionHistory]
  );

  useEffect(() => {
    if (!auth?.authenticated || !selectedBotId) return;
    const timer = setTimeout(() => {
      void loadBotState(selectedBotId);
    }, 0);
    return () => clearTimeout(timer);
  }, [auth?.authenticated, selectedBotId, loadBotState]);

  const bots = bootstrap?.bots || [];
  const selectedBot = bots.find((b) => b.id === selectedBotId) || null;
  const activeSessionId = selectedBotId ? (activeSessionByBot[selectedBotId] ?? null) : null;
  const threadKey = selectedBotId ? `${selectedBotId}:${activeSessionId || 'new'}` : 'none';
  const currentMessages = messagesByThread[threadKey] || [];
  const isStreaming = Boolean(selectedBotId && streamingBotId === selectedBotId);

  const mergedApprovals: PendingApproval[] = [
    ...(botState?.approvals || []),
    ...liveApprovals.filter(
      (la) =>
        la.botId === selectedBotId &&
        !(botState?.approvals || []).some((ba) => ba.id === la.id)
    ),
  ];

  const handleSelectBot = (botId: string) => {
    setSelectedBotId(botId);
    if (isMobile) setMobileView('chat');
  };

  const handleSelectSession = (sessionId: string) => {
    if (!selectedBotId) return;
    setActiveSessionByBot((prev) => ({ ...prev, [selectedBotId]: sessionId }));
    void loadSessionHistory(selectedBotId, sessionId);
  };

  const handleNewSession = () => {
    if (!selectedBotId) return;
    setActiveSessionByBot((prev) => ({ ...prev, [selectedBotId]: null }));
    setMessagesByThread((prev) => ({ ...prev, [`${selectedBotId}:new`]: [] }));
  };

  const handleStop = async () => {
    streamAbortRef.current?.abort();
    if (activeRunId && selectedBotId) {
      await fetch(
        `/api/hermes/runs/${encodeURIComponent(activeRunId)}/stop?botId=${encodeURIComponent(selectedBotId)}`,
        {
          method: 'POST',
          headers: { 'X-Requested-With': 'HermesCompanion' },
        }
      ).catch(() => undefined);
    }
    setStreamingBotId(null);
    setStreamingStatus(null);
    setActiveRunId(null);
  };

  const handleSend = async (text: string, attachments: ChatAttachment[]) => {
    if (!selectedBot) return;
    const botId = selectedBot.id;
    let currentSessId = activeSessionByBot[botId] ?? null;
    const initialThreadKey = `${botId}:${currentSessId || 'new'}`;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      attachments: attachments.length > 0 ? attachments : undefined,
      status: 'done',
    };

    const assistantId = `assistant-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      toolCalls: [],
      status: 'streaming',
    };

    const historyForRequest = [...(messagesByThread[initialThreadKey] || []), userMsg]
      .filter((m) => m.role === 'user' || m.role === 'assistant' || m.role === 'system')
      .map((m) => ({
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      }));

    setMessagesByThread((prev) => ({
      ...prev,
      [initialThreadKey]: [...(prev[initialThreadKey] || []), userMsg, assistantPlaceholder],
    }));
    setStreamingBotId(botId);
    setStreamingStatus('Thinking...');

    const controller = new AbortController();
    streamAbortRef.current = controller;

    let workingKey = initialThreadKey;

    const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
      setMessagesByThread((prev) => ({
        ...prev,
        [workingKey]: (prev[workingKey] || []).map((m) =>
          m.id === assistantId ? updater(m) : m
        ),
      }));
    };

    try {
      const res = await fetch('/api/hermes/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'HermesCompanion',
        },
        body: JSON.stringify({
          botId,
          sessionId: currentSessId || undefined,
          model: selectedModel || selectedBot.model || undefined,
          messages: historyForRequest,
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            dataUrl: a.dataUrl,
          })),
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errObj = (await res.json().catch(() => ({}))) as { error?: string };
        updateAssistant((m) => ({
          ...m,
          status: 'error',
          errorText: errObj.error || `Gateway error (${res.status})`,
        }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.trim()) continue;
          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(line) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (evt.type === 'meta') {
            if (typeof evt.runId === 'string') setActiveRunId(evt.runId);
            if (typeof evt.sessionId === 'string' && !currentSessId) {
              const newSessId = evt.sessionId;
              currentSessId = newSessId;
              const nextKey = `${botId}:${newSessId}`;
              setActiveSessionByBot((prev) => ({ ...prev, [botId]: newSessId }));
              setMessagesByThread((prev) => {
                const existing = prev[workingKey] || [];
                const copy = { ...prev, [nextKey]: existing };
                delete copy[workingKey];
                return copy;
              });
              workingKey = nextKey;
            }
          } else if (evt.type === 'delta' && typeof evt.text === 'string') {
            setStreamingStatus(null);
            updateAssistant((m) => ({
              ...m,
              content: m.content + evt.text,
            }));
          } else if (evt.type === 'reasoning' && typeof evt.text === 'string') {
            updateAssistant((m) => ({
              ...m,
              reasoning: (m.reasoning || '') + evt.text,
            }));
          } else if (evt.type === 'status' && typeof evt.text === 'string') {
            setStreamingStatus(evt.text);
          } else if (evt.type === 'tool') {
            const toolId = String(evt.id || 'tool');
            const toolName = String(evt.name || 'Tool');
            const toolStatus =
              evt.status === 'error'
                ? 'error'
                : evt.status === 'completed'
                  ? 'completed'
                  : 'running';
            const summary = typeof evt.summary === 'string' ? evt.summary : undefined;
            setStreamingStatus(`Running ${toolName}...`);
            updateAssistant((m) => {
              const existing = m.toolCalls || [];
              const idx = existing.findIndex((t) => t.id === toolId);
              const nextList = [...existing];
              if (idx >= 0) {
                nextList[idx] = { id: toolId, name: toolName, status: toolStatus, summary };
              } else {
                nextList.push({ id: toolId, name: toolName, status: toolStatus, summary });
              }
              return { ...m, toolCalls: nextList };
            });
          } else if (evt.type === 'approval' && evt.approval && typeof evt.approval === 'object') {
            const appr = evt.approval as PendingApproval;
            setLiveApprovals((prev) => [...prev, appr]);
          } else if (evt.type === 'error' && typeof evt.error === 'string') {
            updateAssistant((m) => ({
              ...m,
              status: 'error',
              errorText: String(evt.error),
            }));
          }
        }
      }

      updateAssistant((m) => ({
        ...m,
        status: m.status === 'error' ? 'error' : 'done',
      }));
      void loadBotState(botId);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        updateAssistant((m) => ({ ...m, status: 'stopped' }));
      } else {
        updateAssistant((m) => ({
          ...m,
          status: 'error',
          errorText: err instanceof Error ? err.message : 'Connection interrupted.',
        }));
      }
    } finally {
      setStreamingBotId(null);
      setStreamingStatus(null);
      setActiveRunId(null);
    }
  };

  const handleToggleJob = async (job: HermesJob) => {
    if (!selectedBotId) return;
    const nextEnabled = !job.enabled;
    const res = await fetch(`/api/hermes/jobs/${encodeURIComponent(job.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'HermesCompanion',
      },
      body: JSON.stringify({ botId: selectedBotId, enabled: nextEnabled }),
    });
    if (res.ok) {
      setBotState((prev) =>
        prev
          ? {
              ...prev,
              jobs: prev.jobs.map((j) =>
                j.id === job.id ? { ...j, enabled: nextEnabled } : j
              ),
            }
          : prev
      );
    }
  };

  const handleApprovalAction = async (
    approval: PendingApproval,
    choice: 'once' | 'session' | 'deny'
  ) => {
    const res = await fetch('/api/hermes/approval', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'HermesCompanion',
      },
      body: JSON.stringify({
        botId: approval.botId,
        runId: approval.runId,
        approvalId: approval.id,
        choice,
      }),
    });
    if (res.ok) {
      setLiveApprovals((prev) => prev.filter((a) => a.id !== approval.id));
      setBotState((prev) =>
        prev
          ? {
              ...prev,
              approvals: prev.approvals.filter((a) => a.id !== approval.id),
            }
          : prev
      );
    }
  };

  const handleCopyThread = async () => {
    if (currentMessages.length === 0) return false;
    const transcript = currentMessages
      .map((m) => `**${m.role === 'user' ? 'You' : selectedBot?.name || 'Agent'}:**\n${m.content}`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(transcript);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1600);
      return true;
    } catch {
      return false;
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'HermesCompanion' },
    }).catch(() => undefined);
    setBootstrap(null);
    setBotState(null);
    setSettingsOpen(false);
    await checkSession();
  };

  if (auth === null) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
        <BotAvatar name="Hermes" color="#3478F6" size="lg" working />
      </div>
    );
  }

  if (!auth.authenticated) {
    return (
      <AuthGate
        mode={auth.mode}
        onAuthenticated={() => {
          void checkSession();
        }}
      />
    );
  }

  const health = bootstrap?.health || {
    ok: false,
    configured: true,
    status: 'unreachable' as const,
  };
  const allowAttachments = bootstrap?.capabilities.attachments ?? true;
  const workingBotIds = streamingBotId ? { [streamingBotId]: true } : {};

  return (
    <div className="relative flex w-full h-dvh overflow-hidden bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
      {!isOnline && (
        <div
          role="status"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-light-inverse-surface text-light-inverse-on-surface text-[12px] font-label shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline — waiting to reconnect</span>
        </div>
      )}

      {isMobile ? (
        <MobileViews
          bots={bots}
          selectedBot={selectedBot}
          botState={botState}
          activeSessionId={activeSessionId}
          messages={currentMessages}
          loadingMessages={loadingMessages}
          loadingState={loadingState}
          isStreaming={isStreaming}
          streamingStatus={streamingStatus}
          workingBotIds={workingBotIds}
          approvals={mergedApprovals}
          health={health}
          allowAttachments={allowAttachments}
          sendWithCmdEnter={sendWithCmdEnter}
          spellCheck={spellCheck}
          canInstallPwa={isInstallable && !isInstalled}
          mobileView={mobileView}
          onSelectBot={handleSelectBot}
          onBackToList={() => setMobileView('list')}
          onSelectSession={handleSelectSession}
          onNewSession={handleNewSession}
          onSend={handleSend}
          onStop={handleStop}
          onToggleJob={handleToggleJob}
          onApprovalAction={handleApprovalAction}
          onRetryConnection={loadBootstrap}
          onOpenSettings={() => setSettingsOpen(true)}
          onInstallPwa={() => void install()}
          onCopyThread={handleCopyThread}
        />
      ) : (
        <>
          <DesktopSidebar
            bots={bots}
            selectedBotId={selectedBotId}
            workingBotIds={workingBotIds}
            health={health}
            canInstallPwa={isInstallable && !isInstalled}
            onSelectBot={handleSelectBot}
            onNewChat={handleNewSession}
            onOpenSettings={() => setSettingsOpen(true)}
            onInstallPwa={() => void install()}
            onLogout={handleLogout}
          />

          <main className="relative flex-1 flex flex-col min-w-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
            {/* Floating Top Header */}
            <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 pt-3 pb-5 bg-gradient-to-b from-light-surface-container-lowest via-light-surface-container-lowest/80 to-transparent dark:from-dark-surface-container-lowest dark:via-dark-surface-container-lowest/80 pointer-events-none">
              <div className="w-24" />

              {selectedBot ? (
                <button
                  type="button"
                  onClick={() => setInspectorOpen((prev) => !prev)}
                  className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 border border-light-outline-variant/80 dark:border-dark-outline-variant/80 shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors max-w-[260px]"
                >
                  <BotAvatar
                    name={selectedBot.name}
                    avatarUrl={selectedBot.avatarUrl}
                    color={selectedBot.color}
                    shape={selectedBot.shape}
                    size="xs"
                    working={isStreaming}
                  />
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                    {selectedBot.name}
                  </span>
                </button>
              ) : (
                <div />
              )}

              <div className="pointer-events-auto flex items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={currentMessages.length === 0}
                  onClick={() => void handleCopyThread()}
                  className="inline-flex items-center gap-1.5 justify-center px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container shadow-[0_2px_8px_rgba(0,0,0,0.05)] disabled:opacity-40 transition-colors"
                >
                  {copiedShare ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Share className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedShare ? 'Copied' : 'Copy'}</span>
                </button>

                {selectedBot && !inspectorOpen && (
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(true)}
                    aria-label="Open inspector"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors"
                  >
                    <PanelRight className="w-[17px] h-[17px]" />
                  </button>
                )}
              </div>
            </header>

            <ChatThread
              bot={selectedBot}
              messages={currentMessages}
              loadingMessages={loadingMessages}
              isStreaming={isStreaming}
              streamingStatus={streamingStatus}
              approvals={mergedApprovals}
              health={health}
              onRetryConnection={loadBootstrap}
              onApprovalAction={handleApprovalAction}
            />

            <Composer
              botName={selectedBot?.name || 'Agent'}
              disabled={!selectedBot || !health.ok}
              isStreaming={isStreaming}
              allowAttachments={allowAttachments}
              sendWithCmdEnter={sendWithCmdEnter}
              spellCheck={spellCheck}
              onSend={handleSend}
              onStop={handleStop}
            />
          </main>

          {selectedBot && inspectorOpen && (
            <InspectorPanel
              bot={selectedBot}
              botState={botState}
              activeSessionId={activeSessionId}
              loadingState={loadingState}
              onSelectSession={handleSelectSession}
              onNewSession={handleNewSession}
              onToggleJob={handleToggleJob}
              onOpenSettings={() => setSettingsOpen(true)}
              onClose={() => setInspectorOpen(false)}
            />
          )}
        </>
      )}

      <SettingsModal
        open={settingsOpen}
        bootstrap={bootstrap}
        theme={theme}
        sendWithCmdEnter={sendWithCmdEnter}
        spellCheck={spellCheck}
        selectedModel={selectedModel}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onThemeChange={handleThemeChange}
        onSendModeChange={handleSendModeChange}
        onSpellCheckChange={handleSpellCheckChange}
        onModelChange={handleModelChange}
        onInstallPwa={() => void install()}
        onReconnect={loadBootstrap}
        onLogout={handleLogout}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
