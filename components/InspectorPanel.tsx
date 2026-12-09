'use client';

import { useState } from 'react';
import {
  BookOpen,
  Clock,
  MessageSquare,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import type {
  BotStateData,
  HermesBot,
  HermesJob,
} from '@/lib/types';
import { BotAvatar } from './BotAvatar';

interface InspectorPanelProps {
  bot: HermesBot;
  botState: BotStateData | null;
  activeSessionId: string | null;
  loadingState: boolean;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onToggleJob: (job: HermesJob) => Promise<void>;
  onOpenSettings: () => void;
  onClose: () => void;
}

export function InspectorPanel({
  bot,
  botState,
  activeSessionId,
  loadingState,
  onSelectSession,
  onNewSession,
  onToggleJob,
  onOpenSettings,
  onClose,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<'activity' | 'sessions' | 'skills'>('sessions');
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const sessions = botState?.sessions || [];
  const jobs = botState?.jobs || [];
  const skills = botState?.skills || [];
  const supportsJobs = botState?.supports.jobs ?? false;
  const supportsSkills = botState?.supports.skills ?? false;

  return (
    <aside className="flex flex-col w-inspector-w shrink-0 h-dvh bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-l border-light-outline-variant/70 dark:border-dark-outline-variant/70 select-none">
      {/* Header */}
      <header className="flex items-center justify-between px-4 pt-3.5 pb-1 shrink-0">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
        >
          <Settings className="w-[18px] h-[18px]" />
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
        >
          <X className="w-[18px] h-[18px]" />
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-6 flex flex-col gap-5">
        {/* Bot Profile & Tabs */}
        <div className="flex flex-col items-center gap-2.5 pt-1 text-center">
          <BotAvatar
            name={bot.name}
            avatarUrl={bot.avatarUrl}
            color={bot.color}
            shape={bot.shape}
            size="xl"
            isDefault={bot.isDefault}
          />
          <div className="min-w-0 w-full">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
              {bot.name}
            </h2>
            {bot.description && (
              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                {bot.description}
              </p>
            )}
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setTab('sessions')}
              className={`px-3 py-1 rounded-full font-label text-label-md transition-colors ${
                tab === 'sessions'
                  ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              History
            </button>
            {supportsJobs && (
              <button
                type="button"
                onClick={() => setTab('activity')}
                className={`px-3 py-1 rounded-full font-label text-label-md transition-colors ${
                  tab === 'activity'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Routines
              </button>
            )}
            {supportsSkills && (
              <button
                type="button"
                onClick={() => setTab('skills')}
                className={`px-3 py-1 rounded-full font-label text-label-md transition-colors ${
                  tab === 'skills'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Skills
              </button>
            )}
          </div>
        </div>

        {/* Sessions Tab */}
        {tab === 'sessions' && (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Conversations
              </h3>
              <button
                type="button"
                onClick={onNewSession}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-md text-light-on-surface dark:text-dark-on-surface transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New chat</span>
              </button>
            </div>

            {loadingState && sessions.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                Loading sessions...
              </p>
            ) : sessions.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 text-center">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No saved conversations for this agent yet.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {sessions.map((sess) => {
                  const active = sess.id === activeSessionId;
                  return (
                    <li key={sess.id}>
                      <button
                        type="button"
                        onClick={() => onSelectSession(sess.id)}
                        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                          active
                            ? 'bg-light-surface-container dark:bg-dark-surface-container'
                            : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                        }`}
                      >
                        <MessageSquare className="w-4 h-4 mt-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                            {sess.title}
                          </div>
                          {sess.updatedAt && (
                            <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {new Date(sess.updatedAt).toLocaleDateString()}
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
        )}

        {/* Routines Tab */}
        {tab === 'activity' && supportsJobs && (
          <section className="flex flex-col gap-2.5">
            <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Routines
            </h3>
            {jobs.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 text-center">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No scheduled routines configured.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {jobs.map((job) => {
                  const busy = busyJobId === job.id;
                  return (
                    <li key={job.id} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                        <div className="min-w-0">
                          <div className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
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
                        disabled={busy}
                        onClick={async () => {
                          setBusyJobId(job.id);
                          try {
                            await onToggleJob(job);
                          } finally {
                            setBusyJobId(null);
                          }
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                          job.enabled
                            ? 'bg-light-primary-container'
                            : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform ${
                            job.enabled ? 'translate-x-4' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Skills Tab */}
        {tab === 'skills' && supportsSkills && (
          <section className="flex flex-col gap-2">
            <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Installed Skills
            </h3>
            {skills.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 text-center">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No skills reported by this agent.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {skills.map((skill) => (
                  <li
                    key={skill.name}
                    className="flex items-start gap-2.5 p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low"
                  >
                    <BookOpen className="w-4 h-4 mt-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                    <div className="min-w-0">
                      <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {skill.name}
                      </div>
                      {skill.description && (
                        <div className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                          {skill.description}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
