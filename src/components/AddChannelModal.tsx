'use client';

import React, { useState } from 'react';
import { X, Plus, Loader2 } from 'lucide-react';

interface AddChannelModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function AddChannelModal({ open, onClose, onCreated }: AddChannelModalProps) {
  const [input, setInput] = useState('');
  const [nicheTag, setNicheTag] = useState('Ranking Shorts');
  const [dailyUploadTarget, setDailyUploadTarget] = useState(2);
  const [targetUploadTime, setTargetUploadTime] = useState('18:00');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input,
          nicheTag,
          dailyUploadTarget,
          targetUploadTime,
          timezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add channel');
      }
      setInput('');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add channel');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-surface-container border border-primary-container/40 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="font-mono text-[10px] text-primary-container uppercase tracking-widest">
              CONNECT NODE
            </span>
            <h2 className="font-display text-xl font-bold text-on-surface">
              Add YouTube Channel
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
              YouTube @Handle, Channel URL, or Channel ID (UC...)
            </label>
            <input
              type="text"
              required
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="@AuraShorts67 or https://youtube.com/@..."
              className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3.5 py-2.5 text-sm text-on-surface outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                Niche / Label
              </label>
              <input
                type="text"
                value={nicheTag}
                onChange={(e) => setNicheTag(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-sm text-on-surface outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                Daily Upload Target
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={dailyUploadTarget}
                onChange={(e) => setDailyUploadTarget(Number(e.target.value))}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-sm text-on-surface outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                Target Upload Time (24h)
              </label>
              <input
                type="time"
                value={targetUploadTime}
                onChange={(e) => setTargetUploadTime(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-sm text-on-surface outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-xs text-on-surface-variant mb-1.5">
                Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-sm text-on-surface outline-none"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-error-container/40 border border-error/40 text-error text-xs font-mono">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-surface-container-high border border-outline-variant text-xs font-mono text-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary-container font-mono text-xs font-semibold hover:brightness-110 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{loading ? 'Connecting...' : 'Add & Sync Channel'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
