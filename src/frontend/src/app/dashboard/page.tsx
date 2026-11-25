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
  Volume2,
  VolumeX,
  Link as LinkIcon,
  Mic,
  Bell,
  Sparkles,
} from "lucide-react";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";

function toolFor(item: IssueNotification) {
  const qs = [
    item.media_id ? `media_id=${item.media_id}` : "",
    `issue_id=${item.id}`,
  ]
    .filter(Boolean)
    .join("&");
  if (item.issue_category === "broken_link")
    return { label: "Broken Link Analyzer", href: `/dashboard/link-analyzer?${qs}`, Icon: LinkIcon };
  if (item.issue_category === "audio_loss")
    return { label: "Audio Loss Detector", href: `/dashboard/audio-loss?${qs}`, Icon: Volume2 };
  return { label: "Lip-Sync Analyzer", href: `/dashboard/lip-sync?${qs}`, Icon: Mic };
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
        const an = await youtube.getAnalytics();
        setSummary(an.summary);
        setVideos(an.videos || []);
      } catch {
        setSummary(null);
        setVideos([]);
      }

      try {
        const [sum, notifs] = await Promise.all([
          notifications.getSummary(),
          notifications.getNotifications({ limit: 10 }),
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
        `Live scan complete for ${res.account.username}: synced ${res.videos.length} videos and verified description URLs, audio tracks & AV sync.`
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
      iconColor: "text-red-600",
      sub: account ? account.username : "No channel connected",
    },
    {
      label: "Recent Video Views",
      value: totalViews,
      icon: Eye,
      iconColor: "text-[#2A9D8F]",
      sub: "Total views across synced videos",
    },
    {
      label: "Videos Scanned",
      value: videosScanned,
      icon: Video,
      iconColor: "text-[#A78BFA]",
      sub: "Active uploads audited",
    },
  ];

  return (
    <div className="space-y-8">
      {/* ── Section 1: Verified Channel Cards + Scan ── */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
                YouTube Creator Dashboard
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600 border border-red-200">
                Zero Token
              </span>
            </div>
            <p className="text-xs text-[#636E72] mt-0.5">
              {account
                ? `Live scan & media audit for ${account.channel_title || account.username} (${account.username})`
                : "Connect any public YouTube channel to begin zero-token live auditing"}
            </p>
          </div>

          {account ? (
            <button
              onClick={handleScan}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 shadow-sm shrink-0"
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Scanning Channel..." : "Scan Channel"}
            </button>
          ) : (
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-red-600 transition-colors shadow-sm shrink-0"
            >
              <YouTubeIcon size={16} /> Connect Channel
            </Link>
          )}
        </div>

        {scanMessage && (
          <p className="mb-4 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
            {scanMessage}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="p-5 rounded-2xl bg-white border border-gray-100 shadow-sm"
            >
              <div className="flex items-center justify-between text-[#636E72]">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  {card.label}
                </span>
                <card.icon size={18} className={card.iconColor} />
              </div>
              <p className="mt-4 text-3xl font-bold text-[#17212B]">
                {loading ? "—" : card.value.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#636E72] mt-1">{card.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Section 2: Synced Videos & Channel Health Table ── */}
      <section className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
              <Video size={18} className="text-red-600" />
              Synced Videos &amp; Channel Health Table
            </h2>
            <p className="text-xs text-[#636E72] mt-0.5">
              Real-time audit across uploaded videos: views, likes, comments, audio health, and description links
            </p>
          </div>
          {videos.length > 0 && (
            <span className="text-xs font-semibold text-[#636E72]">
              {videos.length} videos synced
            </span>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-[#636E72] py-8 text-center">Loading synced videos...</p>
        ) : videos.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[#F7F8F5] border border-gray-200/80">
            <YouTubeIcon size={32} className="mx-auto text-gray-400 mb-2" />
            <p className="text-sm font-semibold text-[#17212B]">No YouTube channel connected yet</p>
            <p className="text-xs text-[#636E72] mt-1 mb-4">
              Enter any public handle or channel URL to view live scanned videos and diagnostics.
            </p>
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors"
            >
              Connect Channel Now
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-[#636E72] font-semibold">
                  <th className="pb-3 pl-1">Video</th>
                  <th className="pb-3 text-right">Views</th>
                  <th className="pb-3 text-right">Likes</th>
                  <th className="pb-3 text-right">Comments</th>
                  <th className="pb-3 text-center">Audio Health</th>
                  <th className="pb-3 text-center">Broken Links</th>
                  <th className="pb-3 text-right pr-1">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {videos.map((vid) => {
                  const isAudioIntact =
                    vid.has_audio !== false &&
                    !/missing|loss|silent/i.test(vid.audio_status || "");
                  return (
                    <tr key={vid.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-1">
                        <div className="flex items-center gap-3 max-w-md">
                          <img
                            src={vid.thumbnail}
                            alt={vid.title}
                            className="w-16 h-10 object-cover rounded-lg border border-gray-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate" title={vid.title}>
                              {vid.title}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              ID: {vid.id}
                              {vid.lipsync_status === "Drift Detected" && vid.offset_ms != null
                                ? ` · Lip-Sync ${vid.offset_ms > 0 ? "+" : ""}${vid.offset_ms.toFixed(0)} ms`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 text-right font-semibold text-gray-800">
                        {vid.views.toLocaleString()}
                      </td>
                      <td className="py-3.5 text-right font-medium text-gray-700">
                        {vid.likes.toLocaleString()}
                      </td>
                      <td className="py-3.5 text-right font-medium text-gray-700">
                        {vid.comments.toLocaleString()}
                      </td>
                      <td className="py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isAudioIntact
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {isAudioIntact ? <Volume2 size={11} /> : <VolumeX size={11} />}
                          {isAudioIntact ? "Audio Intact" : "Audio Loss"}
                        </span>
                      </td>
                      <td className="py-3.5 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (vid.broken_links_count || 0) > 0
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {(vid.broken_links_count || 0)} broken
                        </span>
                      </td>
                      <td className="py-3.5 text-right pr-1">
                        <a
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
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

      {/* ── Section 3: Integrated Audit Notifications ── */}
      <section
        id="notifications"
        className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
              <Bell size={18} className="text-red-600" />
              Integrated Audit Notifications &amp; Media Alerts
            </h2>
            <p className="text-xs text-[#636E72] mt-0.5">
              {notifSummary
                ? `${notifSummary.total_issues} detected issue(s) · ${notifSummary.unresolved_issues} unresolved across YouTube descriptions, audio tracks & lip-sync`
                : "Live alerts from the latest zero-token channel audit"}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {loading && (
            <p className="text-xs text-[#636E72] py-4 text-center">
              Loading audit notifications...
            </p>
          )}
          {!loading && recentIssues.length === 0 && (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-900">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              <p className="text-xs font-medium">
                No issues detected — all audited description links and audio streams are healthy!
              </p>
            </div>
          )}
          {!loading &&
            recentIssues.map((item) => {
              const tool = toolFor(item);
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border border-gray-100 hover:border-gray-200 transition-colors"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span
                      className={`mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        item.severity === "critical"
                          ? "bg-rose-50 text-rose-600"
                          : item.severity === "warning"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-sky-50 text-sky-600"
                      }`}
                    >
                      <AlertTriangle size={16} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#17212B]">
                          {item.title}
                        </p>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F7F8F5] text-[#636E72] border border-gray-200">
                          {CATEGORY_LABEL[item.issue_category]}
                        </span>
                        {item.http_status && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                            HTTP {item.http_status}
                          </span>
                        )}
                        {item.is_resolved && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            Resolved
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#636E72] mt-0.5 line-clamp-2">
                        {item.description}
                      </p>
                      {item.recommendation && (
                        <p className="text-[11px] text-teal-700 mt-1 font-medium">
                          Fix: {item.recommendation}
                        </p>
                      )}
                      <p className="text-[10px] text-[#94A3B8] mt-1">
                        Audited {new Date(item.analysis_timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={tool.href}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-red-600 transition-colors shrink-0"
                  >
                    <tool.Icon size={14} />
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
