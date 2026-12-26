'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Tv,
  Timer,
  Bell,
  Settings,
  Terminal,
  RefreshCw,
  Menu,
  X,
  Clock,
  Download,
  Wrench,
  ChevronDown,
  ExternalLink,
  BarChart3,
  Film,
  Puzzle,
  ListChecks,
  Radar,
  Sun,
  Moon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { downloadCsvExport } from '@/lib/client-api';

interface MissionShellProps {
  children: React.ReactNode;
  unreadAlerts?: number;
  activeChannelsCount?: number;
  onSyncAll?: () => Promise<void> | void;
  isSyncing?: boolean;
}

const NAV_ITEMS = [
  { href: '/', label: 'Command Dashboard', icon: LayoutDashboard },
  { href: '/channels', label: 'My Channels', icon: Tv },
  { href: '/production', label: 'Production Checklist', icon: ListChecks },
  { href: '/targets', label: 'Upload Targets & Timers', icon: Timer },
  { href: '/competitors', label: 'Competitor Radar', icon: Radar },
  { href: '/alerts', label: 'Alerts & Activity', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const TOOLS_CATEGORIES = [
  {
    category: 'Ranking Tools',
    items: [
      {
        name: 'Ranking Tracker',
        desc: 'Track top ranking channels & keywords',
        href: 'https://vikram-bosak.github.io/yt-ranking-tracker/',
        icon: BarChart3,
      },
      {
        name: 'Ranking Shorts Studio',
        desc: 'Create & edit ranking shorts',
        href: 'https://vikram-bosak.github.io/ranking-shorts-studio/',
        icon: Film,
      },
      {
        name: 'Ranking Shorts Extension',
        desc: 'Browser extension for clip capture',
        href: 'https://vikram-bosak.github.io/ranking-shorts-studio/extension.html',
        icon: Puzzle,
      },
    ],
  },
  {
    category: 'IShowSpeed Tools',
    items: [
      {
        name: 'Speed Shorts Studio',
        desc: 'Create & edit IShowSpeed viral clips',
        href: 'https://vikram-bosak.github.io/speed-shorts-studio/index.html',
        icon: Film,
      },
    ],
  },
];

export function MissionShell({
  children,
  unreadAlerts = 0,
  activeChannelsCount = 0,
  onSyncAll,
  isSyncing = false,
}: MissionShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);
  const [clockText, setClockText] = useState('--:--:-- IST');
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      window.localStorage.setItem('ycc_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      window.localStorage.setItem('ycc_theme', 'light');
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const ist = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      setClockText(`${ist} IST`);
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* TOP BAR */}
      <header className="fixed top-0 right-0 left-0 md:left-64 z-30 h-16 bg-surface/85 backdrop-blur-md border-b border-outline-variant/60 px-4 md:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-sm md:text-base tracking-tight text-primary">
            YOUTUBE COMMAND CENTER
          </span>
        </div>

        <div className="flex items-center gap-2.5 md:gap-3">
          {/* LIGHT / DARK THEME TOGGLE */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center gap-1.5 bg-surface-container-low border border-outline-variant hover:border-primary-container/70 text-on-surface px-2.5 py-1.5 rounded-xl font-mono text-xs transition-all"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-primary-container" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>

          {/* TOOLS DROPDOWN */}
          <div className="relative" ref={toolsRef}>
            <button
              type="button"
              onClick={() => setToolsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 bg-surface-container-low border border-outline-variant hover:border-primary-container/70 text-on-surface px-3 py-1.5 rounded-xl font-mono text-xs transition-all"
            >
              <Wrench className="w-3.5 h-3.5 text-primary-container" />
              <span>Tools</span>
              <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 text-on-surface-variant transition-transform',
                  toolsOpen && 'rotate-180'
                )}
              />
            </button>

            {toolsOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-surface-container-lowest/95 backdrop-blur-xl border border-primary-container/40 rounded-2xl shadow-2xl p-3 z-50 space-y-3 max-h-[80vh] overflow-y-auto">
                {TOOLS_CATEGORIES.map((group) => (
                  <div key={group.category} className="space-y-1.5">
                    <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-primary-container border-b border-outline-variant/50">
                      {group.category}
                    </div>
                    {group.items.map((tool) => {
                      const ToolIcon = tool.icon;
                      return (
                        <a
                          key={tool.href}
                          href={tool.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setToolsOpen(false)}
                          className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl hover:bg-surface-container-high border border-transparent hover:border-primary-container/30 transition-all group"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-primary-container/10 border border-primary-container/30 flex items-center justify-center text-primary-container flex-shrink-0 mt-0.5">
                              <ToolIcon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-display text-xs font-semibold text-on-surface group-hover:text-primary-container">
                                {tool.name}
                              </div>
                              <div className="text-[11px] text-on-surface-variant line-clamp-1">
                                {tool.desc}
                              </div>
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-on-surface-variant group-hover:text-primary-container flex-shrink-0 mt-1" />
                        </a>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 bg-surface-container-low border border-outline-variant px-3 py-1.5 rounded-xl font-mono text-xs text-primary">
            <Clock className="w-3.5 h-3.5 text-primary-container animate-pulse" />
            <span>{clockText}</span>
          </div>

          <div className="hidden lg:flex items-center gap-2 bg-surface-container-low border border-outline-variant px-3 py-1.5 rounded-xl">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary-container opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-tertiary-fixed-dim" />
            </span>
            <span className="font-mono text-[11px] text-tertiary-fixed-dim">SYSTEM NOMINAL</span>
          </div>

          <button
            type="button"
            onClick={() => downloadCsvExport()}
            className="hidden sm:inline-flex items-center gap-1.5 bg-surface-container-high border border-outline-variant hover:border-primary-container text-on-surface px-3 py-1.5 rounded-xl font-mono text-xs transition-all"
          >
            <Download className="w-3.5 h-3.5 text-primary-container" />
            <span>Export CSV</span>
          </button>

          {onSyncAll && (
            <button
              type="button"
              onClick={onSyncAll}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 bg-primary-container text-on-primary-container px-3.5 py-1.5 rounded-xl font-mono text-xs font-semibold hover:brightness-110 transition-all disabled:opacity-60 shadow-lg shadow-primary-container/20"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          )}

          <Link
            href="/alerts"
            className="relative p-2 rounded-xl bg-surface-container-low border border-outline-variant hover:border-primary-container/60 transition-all"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4 text-on-surface" />
            {unreadAlerts > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error-container bg-red-500 text-white font-mono text-[10px] flex items-center justify-center font-bold">
                {unreadAlerts > 9 ? '9+' : unreadAlerts}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* MOBILE DRAWER BACKDROP */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={cn(
          'fixed top-0 left-0 h-screen w-64 z-50 bg-surface-container-lowest border-r border-outline-variant p-4 flex flex-col transition-transform duration-200',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )}
      >
        <div className="flex items-center justify-between mb-6 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-container/10 border border-primary-container/40 flex items-center justify-center text-primary-container">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display font-bold text-xs tracking-tight text-primary">
                YOUTUBE COMMAND
              </div>
              <div className="font-mono text-[10px] text-on-surface-variant">
                MISSION CONTROL v1.0
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 text-on-surface-variant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center justify-between px-3 py-2.5 rounded-xl font-mono text-xs transition-all',
                  active
                    ? 'bg-surface-container-high text-primary border border-primary-container/30'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      'w-4 h-4',
                      active ? 'text-primary-container' : 'text-on-surface-variant'
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {item.href === '/alerts' && unreadAlerts > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px]">
                    {unreadAlerts}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="pt-4 mt-auto border-t border-outline-variant">
          <div className="bg-surface-container-low rounded-xl p-3 border border-outline-variant/60 space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="text-on-surface-variant">NODE CAPACITY</span>
              <span className="text-primary">{activeChannelsCount} ACTIVE</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
              <div
                className="h-full bg-primary-container rounded-full transition-all"
                style={{ width: `${Math.min(100, Math.max(8, activeChannelsCount * 10))}%` }}
              />
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 md:ml-64 pt-20 pb-10 px-4 md:px-6 max-w-[1680px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
