"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  instagram,
  notifications,
  type AnalyticsRaw,
  type InstagramAccount,
  type IssueNotification,
  type NotificationSummary,
} from "@/services/api";
import {
  Users,
  UserPlus,
  LayoutGrid,
  RefreshCw,
  UserMinus,
  TrendingDown,
  Bell,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Link as LinkIcon,
  Volume2,
  Mic,
} from "lucide-react";
import { InstagramIcon } from "@/components/icons/InstagramIcon";

type RelTab = "dont_follow_back" | "mutuals" | "recent_unfollowers";

const REL_PRIVACY_NOTE =
  "Individual follower/following usernames are not shown: the Instagram Graph API does not return them, and AROHA reports relationships as net counts only (SRS privacy rule).";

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
  const [account, setAccount] = useState<InstagramAccount | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsRaw | null>(null);
  const [summary, setSummary] = useState<NotificationSummary | null>(null);
  const [recentIssues, setRecentIssues] = useState<IssueNotification[]>([]);
  const [relTab, setRelTab] = useState<RelTab>("dont_follow_back");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      try {
        const acc = await instagram.getAccount();
        setAccount(acc);
      } catch {
        setAccount(null);
      }

      try {
        const raw = await instagram.getAnalyticsRaw();
        setAnalytics(raw);
      } catch {
        setAnalytics(null);
      }

      try {
        const [sum, notifs] = await Promise.all([
          notifications.getSummary(),
          notifications.getNotifications({ limit: 8 }),
        ]);
        setSummary(sum);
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
      const res = await instagram.sync();
      if (res.audit) {
        setScanMessage(
          `Scan complete: inspected ${res.audit.audited_media_count} Reels. ${res.audit.new_issues_detected} new issue(s), ${res.audit.existing_issues_updated} updated.`
        );
      } else {
        setScanMessage("Scan complete.");
      }
      await loadDashboardData();
    } catch {
      setScanMessage("Scan failed. Please try again.");
    } finally {
      setSyncing(false);
    }
  };

  const followers = analytics?.followers_count?.value ?? 0;
  const following = analytics?.follows_count?.value ?? 0;
  const posts = analytics?.media_count?.value ?? 0;
  const rel = analytics?.relationships;
  const dontFollowBack = rel?.dont_follow_back_count ?? 0;
  const mutuals = rel?.mutuals_count ?? 0;
  const recentUnfollowers = rel?.recent_unfollowers_count ?? 0;
  const relNote = rel?.note || REL_PRIVACY_NOTE;

  const statCards = [
    {
      label: "Total Followers",
      value: followers,
      icon: Users,
      iconColor: "text-[#2A9D8F]",
      sub: account ? `@${account.username}` : "No account connected",
    },
    {
      label: "Total Following",
      value: following,
      icon: UserPlus,
      iconColor: "text-[#A78BFA]",
      sub: "Accounts followed",
    },
    {
      label: "Total Posts",
      value: posts,
      icon: LayoutGrid,
      iconColor: "text-[#E9B44C]",
      sub: "Reels & posts synced",
    },
  ];

  const tabs: { key: RelTab; label: string; count: number; icon: typeof Users }[] = [
    { key: "dont_follow_back", label: "Don't Follow Back", count: dontFollowBack, icon: UserMinus },
    { key: "mutuals", label: "Mutuals", count: mutuals, icon: Users },
    { key: "recent_unfollowers", label: "Recent Unfollowers", count: recentUnfollowers, icon: TrendingDown },
  ];

  return (
    <div className="space-y-8">
      {/* ── Section 1: Verified profile cards + Scan ── */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              Dashboard
            </h1>
            <p className="text-xs text-[#636E72] mt-0.5">
              {account
                ? `Verified profile metrics for @${account.username}`
                : "Connect an Instagram account to see verified metrics"}
            </p>
            {analytics?.demo === true && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
                Demo data — sample profile, not live Instagram numbers. Connect with a real Meta token for live metrics.
              </p>
            )}
          </div>
          {account ? (
            <button
              onClick={handleScan}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#2A9D8F] text-white hover:bg-[#238478] transition-colors disabled:opacity-50 shrink-0"
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Scanning..." : "Scan Entire Account"}
            </button>
          ) : (
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors shrink-0"
            >
              <InstagramIcon size={14} /> Connect Account
            </Link>
          )}
        </div>

        {scanMessage && (
          <p className="mb-4 text-xs font-medium text-[#2A9D8F] bg-teal-50 border border-teal-100 rounded-xl px-4 py-2.5">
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

      {/* ── Section 2: Meta Relationship & Unfollower Scanner ── */}
      <section className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">
          Meta Relationship &amp; Unfollower Scanner
        </h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          Net relationship counts from the latest verified sync
        </p>

        <div className="flex flex-wrap gap-2 mt-5">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setRelTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                relTab === tab.key
                  ? "bg-[#17212B] text-white border-[#17212B]"
                  : "bg-white text-[#636E72] border-gray-200 hover:border-[#17212B] hover:text-[#17212B]"
              }`}
            >
              <tab.icon size={14} />
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <div className="mt-5 p-5 rounded-2xl bg-[#F7F8F5] border border-gray-100">
          {relTab === "dont_follow_back" && (
            <div>
              <p className="text-3xl font-bold text-[#17212B]">{dontFollowBack}</p>
              <p className="text-xs text-[#636E72] mt-1">
                {dontFollowBack === 1 ? "account follows" : "accounts follow"}{" "}
                @{account?.username || "aroha_lmt"} without a follow-back.
              </p>
            </div>
          )}
          {relTab === "mutuals" && (
            <div>
              <p className="text-3xl font-bold text-[#17212B]">{mutuals}</p>
              <p className="text-xs text-[#636E72] mt-1">
                {mutuals === 1 ? "mutual connection" : "mutual connections"} —{" "}
                accounts that follow @{account?.username || "aroha_lmt"} and are
                followed back.
              </p>
            </div>
          )}
          {relTab === "recent_unfollowers" && (
            <div>
              <p className="text-3xl font-bold text-[#17212B]">{recentUnfollowers}</p>
              <p className="text-xs text-[#636E72] mt-1">
                {recentUnfollowers === 0
                  ? "No recent unfollowers — net change is 0."
                  : "accounts unfollowed recently (net change)."}
              </p>
            </div>
          )}
          <p className="text-[11px] text-[#636E72] mt-3 pt-3 border-t border-gray-200">
            {relNote}
          </p>
        </div>
      </section>

      {/* ── Section 3: Notifications & Profile Health Alerts ── */}
      <section
        id="notifications"
        className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
              <Bell size={18} className="text-[#2A9D8F]" />
              Dashboard Notifications &amp; Profile Health Alerts
            </h2>
            <p className="text-xs text-[#636E72] mt-0.5">
              {summary
                ? `${summary.total_issues} issue(s) detected · ${summary.unresolved_issues} unresolved`
                : "Live issues from the latest profile scan"}
            </p>
          </div>
          <Link
            href="/dashboard/notifications"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A9D8F] hover:underline"
          >
            All Notifications <ArrowRight size={14} />
          </Link>
        </div>

        <div className="mt-5 space-y-3">
          {loading && (
            <p className="text-xs text-[#636E72] py-4 text-center">
              Loading alerts...
            </p>
          )}
          {!loading && recentIssues.length === 0 && (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-900">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              <p className="text-xs font-medium">
                No issues detected — all synced Reels are healthy.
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
                        {item.is_resolved && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            Resolved
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#636E72] mt-0.5 line-clamp-2">
                        {item.description}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-1">
                        {new Date(item.analysis_timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={tool.href}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors shrink-0"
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
