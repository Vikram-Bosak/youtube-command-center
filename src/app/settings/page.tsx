'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, Save } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  IS_STATIC_EXPORT,
  apiGetSettings,
  apiSaveSettings,
  getSavedGithubPat,
  saveGithubPat,
} from '@/lib/client-api';

export default function SettingsPage() {
  const [intervalMinutes, setIntervalMinutes] = useState(30);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [browserNotifications, setBrowserNotifications] = useState(false);
  const [githubPat, setGithubPat] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiGetSettings().then((d) => {
      if (d?.autoSyncIntervalMinutes) setIntervalMinutes(d.autoSyncIntervalMinutes);
      if (d?.defaultTimezone) setTimezone(d.defaultTimezone);
      setBrowserNotifications(Boolean(d?.browserNotificationsEnabled));
    });
    setGithubPat(getSavedGithubPat());
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    await apiSaveSettings({
      autoSyncIntervalMinutes: intervalMinutes,
      defaultTimezone: timezone,
      browserNotificationsEnabled: browserNotifications,
    });
    if (IS_STATIC_EXPORT) {
      saveGithubPat(githubPat);
    }
    setSavedMsg('Settings saved successfully.');
  };

  const requestBrowserPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setBrowserNotifications(true);
      new Notification('YouTube Command Center', {
        body: 'Browser upload deadline alerts are now active!',
      });
    }
  };

  return (
    <MissionShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">
            System Settings & Alerts
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Configure background RSS sync intervals, timezone defaults, and browser notifications.
          </p>
        </div>

        <GlassCard>
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                Auto-Sync Interval (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={360}
                value={intervalMinutes}
                onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                Default Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>

            {IS_STATIC_EXPORT && (
              <div>
                <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                  GitHub PAT (Optional — stored only in your browser localStorage to trigger Sync Now / Add Channel)
                </label>
                <input
                  type="password"
                  value={githubPat}
                  onChange={(e) => setGithubPat(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxx"
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60">
              <div>
                <div className="text-sm font-semibold text-on-surface">Browser Notifications</div>
                <div className="text-xs text-on-surface-variant">
                  Show desktop alerts when an upload target is approaching or overdue
                </div>
              </div>
              <button
                type="button"
                onClick={requestBrowserPermission}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high border border-primary-container/40 text-primary-container font-mono text-xs"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{browserNotifications ? 'Enabled' : 'Enable'}</span>
              </button>
            </div>

            {savedMsg && <div className="font-mono text-xs text-tertiary-fixed-dim">{savedMsg}</div>}

            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-primary-container text-on-primary-container px-5 py-2.5 rounded-xl font-mono text-xs font-semibold"
            >
              <Save className="w-4 h-4" />
              <span>Save Settings</span>
            </button>
          </form>
        </GlassCard>

        <GlassCard className="space-y-2.5">
          <h2 className="font-display text-lg font-semibold text-on-surface">
            Telegram Bot Alerts & Google Sheet Sync (GitHub Secrets)
          </h2>
          <p className="text-xs text-on-surface-variant">
            To receive automatic 3-hour Telegram upload summaries &amp; deadline alerts on your phone, add these Secrets in your GitHub Repository (Settings → Secrets and variables → Actions):
          </p>
          <ul className="font-mono text-xs text-primary space-y-1 list-disc list-inside">
            <li>TELEGRAM_BOT_TOKEN — from @BotFather on Telegram</li>
            <li>TELEGRAM_CHAT_ID — your Telegram user/group chat ID</li>
            <li>GOOGLE_SHEET_WEBHOOK_URL — optional Apps Script Web App URL</li>
          </ul>
        </GlassCard>
      </div>
    </MissionShell>
  );
}
