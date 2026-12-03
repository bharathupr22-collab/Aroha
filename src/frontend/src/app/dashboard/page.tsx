"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  youtube,
  notifications,
  type YouTubeAccount,
  type YouTubeVideo,
  type YouTubeAnalyticsSummary,
  type IssueNotification,
  type NotificationSummary,
} from "@/services/api";
import {
  Users,
  Video,
  Eye,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  AudioWaveform,
  VolumeX,
  Link2,
  Scan,
  Bell,
} from "lucide-react";

function toolFor(item: IssueNotification) {
  const qs = [
    item.media_id ? `media_id=${item.media_id}` : "",
    `issue_id=${item.id}`,
  ]
    .filter(Boolean)
    .join("&");
  if (item.issue_category === "broken_link")
    return { label: "Broken Links", href: `/dashboard/link-analyzer?${qs}`, Icon: Link2 };
  if (item.issue_category === "audio_loss")
    return { label: "Audio Loss", href: `/dashboard/audio-loss?${qs}`, Icon: AudioWaveform };
  return { label: "Lip-Sync", href: `/dashboard/lip-sync?${qs}`, Icon: Scan };
}

const CATEGORY_LABEL: Record<IssueNotification["issue_category"], string> = {
  broken_link: "Broken Link",
  audio_loss: "Audio Loss",
  lipsync_mismatch: "Lip-Sync",
};

export default function DashboardHome() {
  const [account, setAccount] = useState<YouTubeAccount | null>(null);
  const [summary, setSummary] = useState<YouTubeAnalyticsSummary | null>(null);
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [notifSummary, setNotifSummary] = useState<NotificationSummary | null>(null);
  const [recentIssues, setRecentIssues] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      try {
        const acc = await youtube.getAccount();
        setAccount(acc);
      } catch {
        setAccount(null);
      }

      try {
        const vids = await youtube.getVideos();
        setVideos(vids || []);
      } catch {
        setVideos([]);
      }

      try {
        const an = await youtube.getAnalytics();
        setSummary(an.summary);
      } catch {
        setSummary(null);
      }

      try {
        const [sum, notifs] = await Promise.all([
          notifications.getSummary(),
          notifications.getNotifications({ limit: 15 }),
        ]);
        setNotifSummary(sum);
        setRecentIssues(notifs || []);
      } catch {
        // empty
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleScan = async () => {
    setSyncing(true);
    setScanMessage(null);
    try {
      const res = await youtube.sync();
      setScanMessage(
        `Scan complete for ${res.account.username}: synced ${res.videos.length} videos and verified description links, audio tracks & AV sync.`
      );
      await loadDashboardData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
    } catch {
      setScanMessage("Live scan failed. Please check network connection and try again.");
    } finally {
      setSyncing(false);
    }
  };

  const subscribers = summary?.subscribers ?? account?.subscribers ?? 0;
  const totalViews = summary?.recent_views ?? 0;
  const videosScanned = summary?.videos_scanned ?? videos.length;

  const statCards = [
    {
      label: "Subscribers",
      value: subscribers,
      icon: Users,
      sub: account ? account.username : "No channel connected",
    },
    {
      label: "Recent Video Views",
      value: totalViews,
      icon: Eye,
      sub: "Total views across synced videos",
    },
    {
      label: "Videos Scanned",
      value: videosScanned,
      icon: Video,
      sub: "Active uploads audited",
    },
  ];

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              YouTube Creator Dashboard
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {account
                ? `Live media integrity audit for ${account.channel_title || account.username} (${account.username})`
                : "Connect a public YouTube channel to begin zero-token automated auditing"}
            </p>
          </div>

          {account ? (
            <button
              type="button"
              onClick={handleScan}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Scanning Channel..." : "Scan Channel"}
            </button>
          ) : (
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity shrink-0"
            >
              Connect Channel
            </Link>
          )}
        </div>

        {scanMessage && (
          <p className="text-xs font-medium text-[var(--text-primary)] bg-[var(--subtle-bg)] border border-[var(--border-subtle)] rounded-lg px-3.5 py-2.5">
            {scanMessage}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]"
            >
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {card.label}
                </span>
                <card.icon size={16} strokeWidth={1.75} />
              </div>
              <p className="mt-3 text-2xl font-semibold text-[var(--text-primary)]">
                {loading ? "—" : card.value.toLocaleString()}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{card.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Synced Videos & Channel Health Table */}
      <section className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Synced Videos &amp; Channel Health
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Automated per-video audit across views, engagement, audio silence, AV sync, and description links
            </p>
          </div>
          {videos.length > 0 && (
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {videos.length} videos synced
            </span>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-[var(--text-muted)] py-8 text-center">
            Loading synced videos...
          </p>
        ) : videos.length === 0 ? (
          <div className="p-8 text-center rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)]">
            <Video size={28} className="mx-auto text-[var(--text-muted)] mb-2" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No YouTube channel connected
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1 mb-4">
              Connect a public handle or channel URL in Settings to start auditing.
            </p>
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)]"
            >
              Connect Channel
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-medium">
                  <th className="pb-3 pl-1">Video</th>
                  <th className="pb-3 text-right">Views</th>
                  <th className="pb-3 text-right">Likes</th>
                  <th className="pb-3 text-center">Audio Health</th>
                  <th className="pb-3 text-center">Lip-Sync</th>
                  <th className="pb-3 text-center">Broken Links</th>
                  <th className="pb-3 text-right pr-1">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {videos.map((vid) => {
                  const isAudioIntact =
                    vid.has_audio !== false &&
                    !/missing|loss|silent/i.test(vid.audio_status || "");
                  const hasDrift =
                    vid.lipsync_status === "Drift Detected" ||
                    (vid.offset_ms != null && Math.abs(vid.offset_ms) > 45);
                  return (
                    <tr key={vid.id} className="hover:bg-[var(--hover-bg)] transition-colors">
                      <td className="py-3 pl-1">
                        <div className="flex items-center gap-3 max-w-md">
                          <img
                            src={vid.thumbnail}
                            alt={vid.title}
                            className="w-16 h-10 object-cover rounded-md border border-[var(--border-subtle)] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)] truncate" title={vid.title}>
                              {vid.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
                              {vid.id}
                              {vid.rms_db != null ? ` · ${vid.rms_db.toFixed(1)} dBFS` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right font-medium text-[var(--text-primary)]">
                        {vid.views.toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-[var(--text-muted)]">
                        {vid.likes.toLocaleString()}
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            isAudioIntact
                              ? "border-[var(--border-subtle)] bg-[var(--subtle-bg)] text-emerald-700 dark:text-emerald-400"
                              : "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                          }`}
                        >
                          {isAudioIntact ? <AudioWaveform size={11} /> : <VolumeX size={11} />}
                          {isAudioIntact ? "Audio Intact" : "Audio Loss"}
                        </span>
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            hasDrift
                              ? "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                              : "border-[var(--border-subtle)] bg-[var(--subtle-bg)] text-[var(--text-muted)]"
                          }`}
                        >
                          {hasDrift && vid.offset_ms != null
                            ? `Drift (${vid.offset_ms > 0 ? "+" : ""}${vid.offset_ms.toFixed(0)} ms)`
                            : vid.lipsync_status || "In Sync"}
                        </span>
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            (vid.broken_links_count || 0) > 0
                              ? "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                              : "border-[var(--border-subtle)] bg-[var(--subtle-bg)] text-[var(--text-muted)]"
                          }`}
                        >
                          {vid.broken_links_count || 0} broken
                        </span>
                      </td>
                      <td className="py-3 text-right pr-1">
                        <a
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors"
                        >
                          Watch <ExternalLink size={11} />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Integrated Audit Notifications */}
      <section
        id="notifications"
        className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] scroll-mt-16"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Bell size={16} strokeWidth={1.75} />
              Integrated Audit Notifications
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {notifSummary
                ? `${notifSummary.total_issues} detected issue(s) · ${notifSummary.unresolved_issues} unresolved across descriptions, audio tracks & lip-sync`
                : "Live alerts from the latest automated channel audit"}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {loading && (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">
              Loading audit notifications...
            </p>
          )}
          {!loading && recentIssues.length === 0 && (
            <div className="flex items-center gap-3 p-4 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)]">
              <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <p className="text-xs text-[var(--text-primary)]">
                No issues detected across audited description links, audio streams, and AV sync.
              </p>
            </div>
          )}
          {!loading &&
            recentIssues.map((item) => {
              const tool = toolFor(item);
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--subtle-bg)]/50"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span className="mt-0.5 w-7 h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--card-bg)] flex items-center justify-center shrink-0 text-red-600 dark:text-red-400">
                      <AlertTriangle size={14} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </p>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[var(--card-bg)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                          {CATEGORY_LABEL[item.issue_category]}
                        </span>
                        {item.http_status && (
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60">
                            HTTP {item.http_status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                        {item.description}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] mt-1">
                        Audited {new Date(item.analysis_timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={tool.href}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors shrink-0"
                  >
                    <tool.Icon size={13} />
                    Open Tool
                  </Link>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
}
