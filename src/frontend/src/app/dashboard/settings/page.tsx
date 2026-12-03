"use client";

import React, { useState, useEffect } from "react";
import {
  youtube,
  consent,
  type YouTubeAccount,
  type ConsentRecord,
  ApiError,
} from "@/services/api";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ExternalLink,
  Trash2,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [account, setAccount] = useState<YouTubeAccount | null>(null);
  const [consents, setConsents] = useState<Record<string, ConsentRecord>>({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [channelInput, setChannelInput] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      try {
        const acc = await youtube.getAccount();
        setAccount(acc);
      } catch {
        setAccount(null);
      }

      try {
        const c = await consent.getAll();
        setConsents(c || {});
      } catch {
        // empty
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleConnectYouTube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelInput.trim()) {
      setError("Please enter a public YouTube handle (e.g. @BharathKM-o3h) or channel URL.");
      return;
    }
    setError(null);
    setSuccess(null);
    setActionLoading(true);

    try {
      const res = await youtube.connect({
        handle: channelInput.trim(),
        max_videos: 6,
      });
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
      setChannelInput("");
      setSuccess(
        `Connected ${res.account.username} (${res.account.subscribers.toLocaleString()} subscribers)! Synced ${res.videos.length} videos.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to connect YouTube channel. Please check the handle or URL.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleSyncAccount = async () => {
    setActionLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await youtube.sync();
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
      setSuccess(
        `Live scan complete for ${res.account.username}! Refreshed ${res.videos.length} videos and descriptions.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to sync YouTube channel.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("Disconnect this YouTube channel? Cached video scans and description links will be cleared.")) {
      return;
    }

    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await youtube.disconnect();
      setAccount(null);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
      setSuccess("YouTube channel disconnected successfully.");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to disconnect YouTube channel.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleConsent = async (type: "media_retention" | "model_training", currentStatus: boolean) => {
    setError(null);
    setSuccess(null);
    try {
      const updated = await consent.update(type, !currentStatus);
      setConsents((prev) => ({
        ...prev,
        [type]: updated,
      }));
      setSuccess(`Updated ${type === "media_retention" ? "Media Retention" : "Model Research Opt-In"} preference.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to update consent preferences.");
      }
    }
  };

  const mediaRetentionGranted = consents["media_retention"]?.consent_status === "granted";
  const modelTrainingGranted = consents["model_training"]?.consent_status === "granted";

  const themeOptions: { mode: ThemeMode; label: string; icon: React.ElementType }[] = [
    { mode: "light", label: "Light", icon: Sun },
    { mode: "dark", label: "Dark", icon: Moon },
    { mode: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Settings &amp; Channel Connection
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Zero-token YouTube channel auditor, appearance preferences, and data consent settings
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Appearance & Theme */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Appearance</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Choose Light, Dark, or System appearance. Saved automatically across sessions.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] shrink-0">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const selected = theme === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setTheme(opt.mode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  selected
                    ? "bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon size={13} strokeWidth={1.75} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Connected YouTube Channel Card */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              YouTube Channel Connection
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Zero-token public channel auditing powered by yt-dlp metadata extraction
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[var(--subtle-bg)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            Zero-Token Mode Active
          </span>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--text-muted)] py-2">Loading channel connection...</p>
        ) : account ? (
          <div className="p-4 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {account.avatar_url ? (
                <img
                  src={account.avatar_url}
                  alt={account.username}
                  className="w-12 h-12 rounded-full border border-[var(--border-subtle)] object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full border border-[var(--border-subtle)] bg-[var(--card-bg)] text-[var(--text-primary)] flex items-center justify-center font-semibold text-base">
                  {account.username.replace("@", "").charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-[var(--text-primary)]">
                    {account.channel_title || account.username}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-emerald-700 dark:text-emerald-400">
                    Connected
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {account.username} · {account.subscribers.toLocaleString()} subscribers
                </p>
                <div className="flex items-center gap-3 mt-1 text-[11px] text-[var(--text-muted)]">
                  <span>
                    ID:{" "}
                    <code className="px-1 py-0.5 rounded bg-[var(--card-bg)] border border-[var(--border-subtle)]">
                      {account.platform_user_id}
                    </code>
                  </span>
                  {account.external_url && (
                    <a
                      href={account.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:underline"
                    >
                      View on YouTube <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncAccount}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors disabled:opacity-50"
              >
                <RefreshCw size={13} className={actionLoading ? "animate-spin" : ""} />
                Re-Scan Channel
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--card-bg)] border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} />
                Disconnect
              </button>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleConnectYouTube} className="p-4 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] space-y-3">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            {account ? "Switch / Connect Another YouTube Channel" : "Connect Public YouTube Channel"}
          </p>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">
              YouTube Handle or Channel URL
            </label>
            <input
              type="text"
              placeholder="e.g. @BharathKM-o3h or https://www.youtube.com/@BharathKM-o3h"
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[var(--card-bg)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-neutral-500"
            />
          </div>

          <button
            type="submit"
            disabled={actionLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {actionLoading && <Loader2 size={13} className="animate-spin" />}
            Connect &amp; Scan Channel
          </button>
        </form>
      </div>

      {/* Informed Consent */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck size={16} strokeWidth={1.75} />
            Data Retention &amp; Informed Consent Policy
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            AROHA never persists raw media or uses analytics data without explicit user consent.
          </p>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">Historical Media Retention</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Allow AROHA to retain reference diagnostic snapshots for longitudinal tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggleConsent("media_retention", mediaRetentionGranted)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-150 ${
                mediaRetentionGranted ? "bg-[var(--text-primary)]" : "bg-neutral-300 dark:bg-neutral-700"
              }`}
              aria-label="Toggle historical media retention"
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-[var(--content-bg)] transition duration-150 ${
                  mediaRetentionGranted ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">AI Model Research Opt-In</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Permit anonymized multimodal synchronization feature vectors to be used for benchmark evaluation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggleConsent("model_training", modelTrainingGranted)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-150 ${
                modelTrainingGranted ? "bg-[var(--text-primary)]" : "bg-neutral-300 dark:bg-neutral-700"
              }`}
              aria-label="Toggle AI model research opt-in"
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-[var(--content-bg)] transition duration-150 ${
                  modelTrainingGranted ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
