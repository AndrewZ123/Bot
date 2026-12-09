'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  LogOut,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type { GatewayHealth, HermesBot } from '@/lib/types';
import { BotAvatar } from './BotAvatar';

interface DesktopSidebarProps {
  bots: HermesBot[];
  selectedBotId: string | null;
  workingBotIds: Record<string, boolean>;
  health: GatewayHealth;
  canInstallPwa: boolean;
  onSelectBot: (botId: string) => void;
  onNewChat: () => void;
  onOpenSettings: () => void;
  onInstallPwa: () => void;
  onLogout: () => void;
}

export function DesktopSidebar({
  bots,
  selectedBotId,
  workingBotIds,
  health,
  canInstallPwa,
  onSelectBot,
  onNewChat,
  onOpenSettings,
  onInstallPwa,
  onLogout,
}: DesktopSidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const normalizedQuery = query.trim().toLowerCase();
  const filteredBots = normalizedQuery
    ? bots.filter(
        (b) =>
          b.name.toLowerCase().includes(normalizedQuery) ||
          b.description.toLowerCase().includes(normalizedQuery)
      )
    : bots;

  const featuredBot = !normalizedQuery ? bots.find((b) => b.isDefault) || bots[0] : undefined;
  const listBots = featuredBot
    ? filteredBots.filter((b) => b.id !== featuredBot.id)
    : filteredBots;

  const grouped = new Map<string, HermesBot[]>();
  for (const b of listBots) {
    const key = b.group || 'Agents';
    const arr = grouped.get(key) || [];
    arr.push(b);
    grouped.set(key, arr);
  }

  return (
    <aside className="relative flex flex-col w-sidebar-w shrink-0 h-dvh bg-light-surface dark:bg-dark-surface border-r border-light-outline-variant/70 dark:border-dark-outline-variant/70 select-none z-10">
      {/* Top Bar: Window dots + Search + New Chat */}
      <header className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
        <div className="flex items-center gap-gutter-sm" aria-hidden="true">
          <span className="w-3 h-3 rounded-full bg-traffic-red shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.12)]" />
          <span className="w-3 h-3 rounded-full bg-traffic-yellow shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.12)]" />
          <span className="w-3 h-3 rounded-full bg-traffic-green shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.12)]" />
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setQuery('');
            }}
            aria-label="Search agents"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors"
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onNewChat}
            aria-label="Start new chat"
            title="New chat"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant/80 dark:border-dark-outline-variant/80 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors"
          >
            <Plus className="w-[17px] h-[17px]" />
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="px-3 pb-2 shrink-0">
          <div className="flex items-center gap-2 px-3 h-9 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
            <Search className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter agents..."
              autoFocus
              className="w-full bg-transparent border-none text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Featured Default Bot Hero */}
      {featuredBot && (
        <div className="flex flex-col items-center pt-1 pb-2.5 px-4 shrink-0">
          <button
            type="button"
            onClick={() => onSelectBot(featuredBot.id)}
            className="group flex flex-col items-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <div
              className={`relative flex items-center justify-center w-20 h-20 rounded-lg transition-colors ${
                selectedBotId === featuredBot.id
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                  : 'bg-light-surface-container-high/90 dark:bg-dark-surface-container-high/90 group-hover:bg-light-surface-container-highest dark:group-hover:bg-dark-surface-container-highest'
              }`}
            >
              <BotAvatar
                name={featuredBot.name}
                avatarUrl={featuredBot.avatarUrl}
                color={featuredBot.color}
                shape={featuredBot.shape}
                size="lg"
                isDefault={featuredBot.isDefault}
                working={Boolean(workingBotIds[featuredBot.id])}
              />
            </div>
            <span className="max-w-[180px] truncate font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              {featuredBot.name}
            </span>
          </button>
        </div>
      )}

      {/* Scrollable Agent List */}
      <nav
        aria-label="Hermes agents"
        className="flex-1 overflow-y-auto no-scrollbar px-2.5 pb-3 flex flex-col gap-gutter-md"
      >
        {bots.length === 0 ? (
          <div className="px-3 py-6 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {health.ok
              ? 'No agents returned by gateway.'
              : 'Waiting for gateway connection.'}
          </div>
        ) : listBots.length === 0 && normalizedQuery ? (
          <div className="px-3 py-6 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No matching agents.
          </div>
        ) : (
          Array.from(grouped.entries()).map(([groupName, groupBots]) => {
            const isCollapsed = !!collapsedGroups[groupName];
            return (
              <section key={groupName}>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [groupName]: !prev[groupName],
                    }))
                  }
                  className="w-full px-2 py-1.5 rounded-DEFAULT flex items-center justify-between hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {groupName}
                  </span>
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                  )}
                </button>
                {!isCollapsed && (
                  <ul className="flex flex-col gap-0.5 mt-0.5">
                    {groupBots.map((bot) => {
                      const active = selectedBotId === bot.id;
                      const preview = bot.lastMessagePreview || bot.description;
                      return (
                        <li key={bot.id}>
                          <button
                            type="button"
                            onClick={() => onSelectBot(bot.id)}
                            className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-md text-left transition-colors ${
                              active
                                ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high'
                                : 'hover:bg-light-surface-container-high/70 dark:hover:bg-dark-surface-container-high/70'
                            }`}
                          >
                            <BotAvatar
                              name={bot.name}
                              avatarUrl={bot.avatarUrl}
                              color={bot.color}
                              shape={bot.shape}
                              size="md"
                              working={Boolean(workingBotIds[bot.id])}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                                {bot.name}
                              </div>
                              {preview && (
                                <div className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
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
          })
        )}
      </nav>

      {/* Account / Gateway Popover */}
      {popoverOpen && (
        <div className="absolute bottom-14 left-2.5 w-60 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl p-1.5 z-40">
          <ul role="menu" className="flex flex-col gap-0.5">
            {canInstallPwa && (
              <li role="none">
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    onInstallPwa();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-DEFAULT text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
                >
                  <Download className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                  <span className="font-body text-body-sm">Install App</span>
                </button>
              </li>
            )}
            <li role="none">
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenSettings();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-DEFAULT text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
              >
                <Settings className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                <span className="font-body text-body-sm">Settings</span>
              </button>
            </li>
            <li
              role="separator"
              className="my-1 border-t border-light-outline-variant dark:border-dark-outline-variant"
            />
            <li role="none">
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-DEFAULT text-left text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
              >
                <LogOut className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                <span className="font-body text-body-sm">Sign out</span>
              </button>
            </li>
          </ul>
        </div>
      )}

      {/* Sticky Bottom Workspace Bar */}
      <footer className="flex items-center justify-between px-3 py-2.5 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface dark:bg-dark-surface shrink-0">
        <button
          type="button"
          onClick={() => setPopoverOpen((prev) => !prev)}
          className="min-w-0 flex items-center gap-2 px-1.5 py-1 rounded-DEFAULT hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              health.ok ? 'bg-traffic-green' : 'bg-light-error'
            }`}
            aria-hidden="true"
          />
          <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
            {health.gatewayHost || 'Hermes Gateway'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
        >
          <Settings className="w-[17px] h-[17px]" />
        </button>
      </footer>
    </aside>
  );
}
