'use client';

import { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Share,
  X,
} from 'lucide-react';
import type {
  BotStateData,
  ChatAttachment,
  ChatMessage,
  GatewayHealth,
  HermesBot,
  HermesJob,
  PendingApproval,
} from '@/lib/types';
import { BotAvatar } from './BotAvatar';
import { ChatThread } from './ChatThread';
import { Composer } from './Composer';

interface MobileViewsProps {
  bots: HermesBot[];
  selectedBot: HermesBot | null;
  botState: BotStateData | null;
  activeSessionId: string | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  loadingState: boolean;
  isStreaming: boolean;
  streamingStatus: string | null;
  workingBotIds: Record<string, boolean>;
  approvals: PendingApproval[];
  health: GatewayHealth;
  allowAttachments: boolean;
  sendWithCmdEnter: boolean;
  spellCheck: boolean;
  canInstallPwa: boolean;
  mobileView: 'list' | 'chat';
  onSelectBot: (botId: string) => void;
  onBackToList: () => void;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onSend: (text: string, attachments: ChatAttachment[]) => void;
  onStop: () => void;
  onToggleJob: (job: HermesJob) => Promise<void>;
  onApprovalAction: (
    approval: PendingApproval,
    choice: 'once' | 'session' | 'deny'
  ) => Promise<void>;
  onRetryConnection: () => void;
  onOpenSettings: () => void;
  onInstallPwa: () => void;
  onCopyThread: () => Promise<boolean>;
}

function formatCompactTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function MobileViews({
  bots,
  selectedBot,
  botState,
  activeSessionId,
  messages,
  loadingMessages,
  loadingState,
  isStreaming,
  streamingStatus,
  workingBotIds,
  approvals,
  health,
  allowAttachments,
  sendWithCmdEnter,
  spellCheck,
  canInstallPwa,
  mobileView,
  onSelectBot,
  onBackToList,
  onSelectSession,
  onNewSession,
  onSend,
  onStop,
  onToggleJob,
  onApprovalAction,
  onRetryConnection,
  onOpenSettings,
  onInstallPwa,
  onCopyThread,
}: MobileViewsProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<'all' | 'bots' | 'sessions'>('all');
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const featuredBot = bots.find((b) => b.isDefault) || bots[0];
  const restBots = featuredBot ? bots.filter((b) => b.id !== featuredBot.id) : bots;

  const grouped = new Map<string, HermesBot[]>();
  for (const b of restBots) {
    const key = b.group || 'Agents';
    const list = grouped.get(key) || [];
    list.push(b);
    grouped.set(key, list);
  }

  const sessions = botState?.sessions || [];
  const jobs = botState?.jobs || [];
  const skills = botState?.skills || [];
  const normalizedQ = searchQuery.trim().toLowerCase();

  const matchingBots = bots.filter(
    (b) =>
      !normalizedQ ||
      b.name.toLowerCase().includes(normalizedQ) ||
      b.description.toLowerCase().includes(normalizedQ)
  );
  const matchingSessions = sessions.filter(
    (s) =>
      !normalizedQ ||
      s.title.toLowerCase().includes(normalizedQ) ||
      (s.preview && s.preview.toLowerCase().includes(normalizedQ))
  );

  return (
    <div className="relative flex-1 flex flex-col h-dvh w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest overflow-hidden">
      {/* ==================== VIEW 1: HOME BOT LIST ==================== */}
      {mobileView === 'list' && (
        <div className="relative flex-1 flex flex-col h-full">
          <header className="flex items-center justify-between px-4 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-2 shrink-0 z-20">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings and gateway"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
            >
              <Settings className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              {canInstallPwa && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  aria-label="Install app"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
                >
                  <Download className="w-5 h-5" />
                </button>
              )}
              {selectedBot && (
                <button
                  type="button"
                  onClick={() => {
                    onNewSession();
                    onSelectBot(selectedBot.id);
                  }}
                  aria-label="New chat"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
                >
                  <Plus className="w-[22px] h-[22px]" />
                </button>
              )}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-24 flex flex-col">
            {!health.ok && bots.length === 0 ? (
              <div className="my-auto mx-auto max-w-xs text-center p-5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {health.status === 'unconfigured'
                    ? 'Gateway not configured'
                    : 'Gateway unavailable'}
                </h2>
                <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {health.error || 'Check HERMES_GATEWAY_URL and HERMES_API_KEY.'}
                </p>
                <button
                  type="button"
                  onClick={onRetryConnection}
                  className="mt-3 px-4 py-2 rounded-full bg-light-primary-container text-white font-label text-label-md"
                >
                  Reconnect
                </button>
              </div>
            ) : (
              <>
                {featuredBot && (
                  <div className="flex flex-col items-center pt-2 pb-5">
                    <button
                      type="button"
                      onClick={() => onSelectBot(featuredBot.id)}
                      className="flex flex-col items-center gap-2.5 active:scale-95 transition-transform"
                    >
                      <div className="relative flex items-center justify-center w-24 h-24">
                        <BotAvatar
                          name={featuredBot.name}
                          avatarUrl={featuredBot.avatarUrl}
                          color={featuredBot.color}
                          shape={featuredBot.shape}
                          size="xl"
                          isDefault={featuredBot.isDefault}
                          working={Boolean(workingBotIds[featuredBot.id])}
                          className="!w-24 !h-24 !text-[30px]"
                        />
                      </div>
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {featuredBot.name}
                      </span>
                    </button>
                  </div>
                )}

                {Array.from(grouped.entries()).map(([groupName, groupBots]) => {
                  const collapsed = !!collapsedGroups[groupName];
                  return (
                    <section key={groupName} className="mb-4">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [groupName]: !prev[groupName],
                          }))
                        }
                        className="flex items-center gap-1 py-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        <span className="font-body text-body-md">{groupName}</span>
                        {collapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      {!collapsed && (
                        <ul className="flex flex-col gap-1 mt-1">
                          {groupBots.map((bot) => {
                            const preview = bot.lastMessagePreview || bot.description;
                            const timeLabel = formatCompactTime(bot.lastActivityAt);
                            return (
                              <li key={bot.id}>
                                <button
                                  type="button"
                                  onClick={() => onSelectBot(bot.id)}
                                  className="w-full flex items-center gap-3.5 py-2.5 text-left active:bg-light-surface-container-low dark:active:bg-dark-surface-container-low rounded-lg px-1 transition-colors"
                                >
                                  <BotAvatar
                                    name={bot.name}
                                    avatarUrl={bot.avatarUrl}
                                    color={bot.color}
                                    shape={bot.shape}
                                    size="lg"
                                    working={Boolean(workingBotIds[bot.id])}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                                        {bot.name}
                                      </span>
                                      {timeLabel && (
                                        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 tabular-nums">
                                          {timeLabel}
                                        </span>
                                      )}
                                    </div>
                                    {preview && (
                                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                        {preview}
                                      </div>
                                    )}
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </>
            )}
          </div>

          {/* Bottom Floating Search Bar */}
          <div className="absolute bottom-0 left-0 right-0 px-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-6 bg-gradient-to-t from-light-surface-container-lowest via-light-surface-container-lowest/90 to-transparent dark:from-dark-surface-container-lowest dark:via-dark-surface-container-lowest/90 flex items-center gap-3 z-20 pointer-events-none">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="pointer-events-auto flex-1 h-12 px-4 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center gap-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant active:scale-[0.98] transition-transform"
            >
              <Search className="w-5 h-5" />
              <span className="font-body text-body-md">Search</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== VIEW 2: MOBILE CHAT SCREEN ==================== */}
      {mobileView === 'chat' && (
        <div className="relative flex-1 flex flex-col h-full">
          <header className="absolute top-0 left-0 right-0 z-20 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] px-4 pb-2 ios-top-blur flex items-center justify-between pointer-events-none">
            <button
              type="button"
              onClick={onBackToList}
              aria-label="Back to agents"
              className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
            >
              <ChevronLeft className="w-[22px] h-[22px]" />
            </button>

            {selectedBot && (
              <button
                type="button"
                onClick={() => setProfileSheetOpen(true)}
                className="pointer-events-auto flex flex-col items-center -mt-1 active:scale-95 transition-transform max-w-[200px]"
              >
                <BotAvatar
                  name={selectedBot.name}
                  avatarUrl={selectedBot.avatarUrl}
                  color={selectedBot.color}
                  shape={selectedBot.shape}
                  size="lg"
                  working={isStreaming}
                  className="-mb-3 z-10 drop-shadow-md"
                />
                <span className="px-4 py-1.5 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 max-w-full">
                  <span className="block font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {selectedBot.name}
                  </span>
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onNewSession}
              aria-label="New chat"
              className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
            >
              <Plus className="w-5 h-5" />
            </button>
          </header>

          <ChatThread
            bot={selectedBot}
            messages={messages}
            loadingMessages={loadingMessages}
            isStreaming={isStreaming}
            streamingStatus={streamingStatus}
            approvals={approvals}
            health={health}
            isMobile
            onRetryConnection={onRetryConnection}
            onApprovalAction={onApprovalAction}
          />

          <Composer
            botName={selectedBot?.name || 'Agent'}
            disabled={!selectedBot || !health.ok}
            isStreaming={isStreaming}
            allowAttachments={allowAttachments}
            sendWithCmdEnter={sendWithCmdEnter}
            spellCheck={spellCheck}
            isMobile
            onSend={onSend}
            onStop={onStop}
          />
        </div>
      )}

      {/* ==================== SEARCH OVERLAY ==================== */}
      {searchOpen && (
        <div className="fixed inset-0 z-40 flex flex-col bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest pt-safe pb-safe">
          <div className="flex items-center gap-2 px-4 py-3 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                ['all', 'All'],
                ['bots', 'Agents'],
                ['sessions', 'History'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSearchFilter(id)}
                className={`px-3.5 py-1.5 rounded-full font-label text-label-md shrink-0 transition-colors ${
                  searchFilter === id
                    ? 'bg-light-on-surface dark:bg-dark-on-surface text-light-surface-container-lowest dark:text-dark-surface-container-lowest'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <ul className="flex-1 overflow-y-auto no-scrollbar px-4 py-2 flex flex-col gap-2">
            {(searchFilter === 'all' || searchFilter === 'bots') &&
              matchingBots.map((bot) => (
                <li key={bot.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      onSelectBot(bot.id);
                    }}
                    className="w-full flex items-center justify-between py-2 text-left"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <BotAvatar
                        name={bot.name}
                        avatarUrl={bot.avatarUrl}
                        color={bot.color}
                        shape={bot.shape}
                        size="lg"
                      />
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {bot.name}
                      </span>
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      Agent
                    </span>
                  </button>
                </li>
              ))}

            {(searchFilter === 'all' || searchFilter === 'sessions') &&
              matchingSessions.map((sess) => (
                <li key={sess.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      onSelectSession(sess.id);
                      if (selectedBot) onSelectBot(selectedBot.id);
                    }}
                    className="w-full flex items-center justify-between py-2 text-left"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container inline-flex items-center justify-center shrink-0">
                        <MessageSquare className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                      </span>
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {sess.title}
                      </span>
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      Chat
                    </span>
                  </button>
                </li>
              ))}

            {matchingBots.length === 0 && matchingSessions.length === 0 && (
              <li className="py-10 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No matching agents or conversations.
              </li>
            )}
          </ul>

          <div className="px-4 py-3 flex items-center gap-2.5 shrink-0 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
            <div className="flex-1 h-11 px-3.5 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center gap-2">
              <Search className="w-5 h-5 text-light-on-surface dark:text-dark-on-surface shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search agents or chats"
                autoFocus
                className="flex-1 bg-transparent border-none focus:outline-none font-body text-[16px] text-light-on-surface dark:text-dark-on-surface p-0"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              aria-label="Close search"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== BOT PROFILE / HISTORY SHEET ==================== */}
      {profileSheetOpen && selectedBot && (
        <div
          className="fixed inset-0 z-40 bg-black/35 flex flex-col justify-end"
          onClick={() => setProfileSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-[88%] rounded-t-xl bg-light-surface dark:bg-dark-surface flex flex-col overflow-hidden shadow-2xl pb-safe"
          >
            <header className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
              <button
                type="button"
                onClick={() => setProfileSheetOpen(false)}
                aria-label="Close"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await onCopyThread();
                  if (ok) {
                    setCopiedShare(true);
                    setTimeout(() => setCopiedShare(false), 1600);
                  }
                }}
                aria-label="Copy transcript"
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full ios-glass border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
              >
                {copiedShare ? <Check className="w-4 h-4" /> : <Share className="w-4 h-4" />}
                <span>{copiedShare ? 'Copied' : 'Copy chat'}</span>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-8 flex flex-col gap-4">
              <div className="flex flex-col items-center gap-2 pt-1 pb-2 text-center">
                <BotAvatar
                  name={selectedBot.name}
                  avatarUrl={selectedBot.avatarUrl}
                  color={selectedBot.color}
                  shape={selectedBot.shape}
                  size="xl"
                  isDefault={selectedBot.isDefault}
                />
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {selectedBot.name}
                </h2>
                {selectedBot.description && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                    {selectedBot.description}
                  </p>
                )}
              </div>

              {/* Conversations */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-2">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Conversations
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onNewSession();
                      setProfileSheetOpen(false);
                    }}
                    className="font-label text-label-md text-light-primary dark:text-dark-primary"
                  >
                    New chat
                  </button>
                </div>
                <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50 ios-card">
                  {loadingState && sessions.length === 0 ? (
                    <div className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Loading sessions...
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No past sessions yet.
                    </div>
                  ) : (
                    sessions.slice(0, 12).map((sess) => (
                      <button
                        key={sess.id}
                        type="button"
                        onClick={() => {
                          onSelectSession(sess.id);
                          setProfileSheetOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-4 py-3 text-left ${
                          sess.id === activeSessionId
                            ? 'bg-light-surface-container-low dark:bg-dark-surface-container-low'
                            : ''
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <MessageSquare className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {sess.title}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Routines */}
              {botState?.supports.jobs && (
                <div className="flex flex-col gap-1.5">
                  <span className="px-2 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Routines
                  </span>
                  <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50 ios-card">
                    {jobs.length === 0 ? (
                      <div className="px-4 py-3.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No scheduled routines.
                      </div>
                    ) : (
                      jobs.map((job) => (
                        <div
                          key={job.id}
                          className="flex items-center justify-between px-4 py-3 gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Clock className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                            <div className="min-w-0">
                              <div className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {job.name}
                              </div>
                              {job.schedule && (
                                <div className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                  {job.schedule}
                                </div>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={job.enabled}
                            disabled={busyJobId === job.id}
                            onClick={async () => {
                              setBusyJobId(job.id);
                              try {
                                await onToggleJob(job);
                              } finally {
                                setBusyJobId(null);
                              }
                            }}
                            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                              job.enabled
                                ? 'bg-light-primary-container'
                                : 'bg-light-on-surface-variant/40'
                            }`}
                          >
                            <span
                              className={`inline-block h-6 w-6 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform ${
                                job.enabled ? 'translate-x-5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Skills */}
              {botState?.supports.skills && skills.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="px-2 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Skills ({skills.length})
                  </span>
                  <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50 ios-card">
                    {skills.map((skill) => (
                      <div key={skill.name} className="flex items-center gap-3 px-4 py-3">
                        <BookOpen className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                        <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {skill.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
