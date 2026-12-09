'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type {
  ChatMessage,
  GatewayHealth,
  HermesBot,
  PendingApproval,
} from '@/lib/types';
import { BotAvatar } from './BotAvatar';
import { MarkdownContent } from './MarkdownContent';

interface ChatThreadProps {
  bot: HermesBot | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  isStreaming: boolean;
  streamingStatus: string | null;
  approvals: PendingApproval[];
  health: GatewayHealth;
  isMobile?: boolean;
  onRetryConnection: () => void;
  onApprovalAction: (
    approval: PendingApproval,
    choice: 'once' | 'session' | 'deny'
  ) => Promise<void>;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function ChatThread({
  bot,
  messages,
  loadingMessages,
  isStreaming,
  streamingStatus,
  approvals,
  health,
  isMobile = false,
  onRetryConnection,
  onApprovalAction,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});
  const [busyApprovalId, setBusyApprovalId] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, approvals.length, streamingStatus]);

  if (!health.ok && messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="max-w-sm rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/80 dark:border-dark-outline-variant/80 p-6">
          <div className="w-11 h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container mx-auto mb-3 flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {health.status === 'unconfigured'
              ? 'Gateway not configured'
              : health.status === 'unauthorized'
                ? 'Gateway rejected credentials'
                : 'Gateway unreachable'}
          </h2>
          <p className="mt-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            {health.error ||
              'Set HERMES_GATEWAY_URL and HERMES_API_KEY in your server environment to load agents.'}
          </p>
          <button
            type="button"
            onClick={onRetryConnection}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-light-primary-container text-white font-label text-label-md hover:bg-light-primary transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reconnect</span>
          </button>
        </div>
      </div>
    );
  }

  if (!bot) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Select an agent from the sidebar to start chatting.
        </p>
      </div>
    );
  }

  if (loadingMessages && messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-3">
        <BotAvatar
          name={bot.name}
          avatarUrl={bot.avatarUrl}
          color={bot.color}
          shape={bot.shape}
          size="lg"
          working
        />
        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Loading conversation...
        </span>
      </div>
    );
  }

  const topPadClass = isMobile ? 'pt-28 pb-28 px-4' : 'pt-14 pb-4 px-6';

  return (
    <div
      className={`flex-1 overflow-y-auto no-scrollbar ${topPadClass} flex flex-col gap-2.5 max-w-3xl w-full mx-auto`}
    >
      {messages.length === 0 && !isStreaming && (
        <div className="my-auto flex flex-col items-center text-center px-4 py-8">
          <BotAvatar
            name={bot.name}
            avatarUrl={bot.avatarUrl}
            color={bot.color}
            shape={bot.shape}
            size="xl"
            isDefault={bot.isDefault}
            className="mb-3"
          />
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            {bot.name}
          </h2>
          {bot.description && (
            <p className="mt-1 max-w-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              {bot.description}
            </p>
          )}
          <p className="mt-3 font-label text-label-md text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
            Send a message below to start a new session.
          </p>
        </div>
      )}

      {messages.map((msg, index) => {
        const prev = messages[index - 1];
        const showTimeSeparator =
          index === 0 ||
          (prev &&
            new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() >
              1000 * 60 * 20);

        if (msg.role === 'user') {
          return (
            <div key={msg.id} className="flex flex-col gap-1.5">
              {showTimeSeparator && formatMessageTime(msg.createdAt) && (
                <div className="self-center py-1 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {formatMessageTime(msg.createdAt)}
                </div>
              )}
              <div
                className={`self-end max-w-[85%] md:max-w-[440px] ${
                  isMobile
                    ? 'rounded-xl user-bubble-blue px-4 py-2.5'
                    : 'rounded-lg bg-light-primary-container px-4 py-2'
                } text-white`}
              >
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.attachments.map((att) =>
                      att.mimeType.startsWith('image/') ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={att.id}
                          src={att.dataUrl}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="max-h-40 rounded-md object-cover border border-white/20"
                        />
                      ) : (
                        <span
                          key={att.id}
                          className="text-[12px] bg-white/15 px-2.5 py-1 rounded-sm"
                        >
                          {att.name}
                        </span>
                      )
                    )}
                  </div>
                )}
                {msg.content && (
                  <p className="font-body text-body-md md:text-body-sm whitespace-pre-wrap break-words">
                    {msg.content}
                  </p>
                )}
              </div>
            </div>
          );
        }

        const isReasoningOpen = !!expandedReasoning[msg.id];
        const isWorkingPlaceholder =
          msg.status === 'streaming' &&
          !msg.content &&
          (!msg.toolCalls || msg.toolCalls.length === 0);

        if (isWorkingPlaceholder) {
          return (
            <div key={msg.id} className="self-start flex items-center gap-2.5 py-1.5">
              <BotAvatar
                name={bot.name}
                avatarUrl={bot.avatarUrl}
                color={bot.color}
                shape={bot.shape}
                size="sm"
              />
              <span className="typing-shimmer font-body text-body-sm">
                {streamingStatus || 'Working...'}
              </span>
            </div>
          );
        }

        return (
          <div key={msg.id} className="flex flex-col gap-1.5">
            {showTimeSeparator && formatMessageTime(msg.createdAt) && (
              <div className="self-center py-1 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {formatMessageTime(msg.createdAt)}
              </div>
            )}
            <div className="self-start max-w-[92%] md:max-w-[560px] rounded-xl md:rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 text-light-on-surface dark:text-dark-on-surface flex flex-col gap-2">
              {msg.reasoning && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedReasoning((prevMap) => ({
                        ...prevMap,
                        [msg.id]: !prevMap[msg.id],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                  >
                    {isReasoningOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>Reasoning</span>
                  </button>
                  {isReasoningOpen && (
                    <div className="mt-1.5 pl-3 border-l border-light-outline-variant dark:border-dark-outline-variant text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-wrap">
                      {msg.reasoning}
                    </div>
                  )}
                </div>
              )}

              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="flex flex-col gap-1.5 pb-1">
                  {msg.toolCalls.map((tc) => (
                    <div
                      key={tc.id}
                      className="flex items-center gap-2 text-[12px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      {tc.status === 'running' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-light-primary-container shrink-0" />
                      ) : tc.status === 'error' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-light-error shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-light-secondary dark:text-dark-secondary shrink-0" />
                      )}
                      <Wrench className="w-3 h-3 shrink-0 opacity-70" />
                      <span className="truncate font-medium text-light-on-surface dark:text-dark-on-surface">
                        {tc.name}
                      </span>
                      {tc.summary && <span className="truncate opacity-80">· {tc.summary}</span>}
                    </div>
                  ))}
                </div>
              )}

              {msg.content && <MarkdownContent content={msg.content} />}

              {msg.status === 'streaming' && streamingStatus && (
                <div className="flex items-center gap-2 pt-1">
                  <span className="typing-shimmer font-body text-[12px]">
                    {streamingStatus}
                  </span>
                </div>
              )}

              {msg.status === 'stopped' && (
                <span className="text-[11px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Generation stopped
                </span>
              )}

              {msg.status === 'error' && msg.errorText && (
                <div className="flex items-center gap-1.5 text-[12px] text-light-error dark:text-red-400">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{msg.errorText}</span>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Pending tool approvals */}
      {approvals.map((appr) => {
        const busy = busyApprovalId === appr.id;
        return (
          <div
            key={appr.id}
            className="self-start max-w-[92%] md:max-w-[520px] rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3 shadow-xs"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-badge-star mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Approval needed · {appr.toolName}
                </div>
                <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {appr.description}
                </p>
                {appr.command && (
                  <pre className="mt-2 p-2.5 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-[12px] overflow-x-auto text-light-on-surface dark:text-dark-on-surface">
                    {appr.command}
                  </pre>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusyApprovalId(appr.id);
                  try {
                    await onApprovalAction(appr, 'once');
                  } finally {
                    setBusyApprovalId(null);
                  }
                }}
                className="px-3.5 py-1.5 rounded-full bg-light-primary-container text-white font-label text-label-md hover:bg-light-primary disabled:opacity-50 transition-colors"
              >
                Allow once
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusyApprovalId(appr.id);
                  try {
                    await onApprovalAction(appr, 'session');
                  } finally {
                    setBusyApprovalId(null);
                  }
                }}
                className="px-3.5 py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-50 transition-colors"
              >
                Allow session
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusyApprovalId(appr.id);
                  try {
                    await onApprovalAction(appr, 'deny');
                  } finally {
                    setBusyApprovalId(null);
                  }
                }}
                className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-error dark:text-red-400 font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low disabled:opacity-50 transition-colors"
              >
                Deny
              </button>
            </div>
          </div>
        );
      })}

      <div ref={bottomRef} />
    </div>
  );
}
