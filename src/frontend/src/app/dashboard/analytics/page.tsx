"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  youtube,
  type YouTubeAccount,
  type YouTubeAnalytics,
} from "@/services/api";
import {
  Users,
  Eye,
  Percent,
  Video,
  RefreshCw,
  ExternalLink,
  TrendingUp,
  BarChart2,
  Download,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function AnalyticsDashboard() {
  const [account, setAccount] = useState<YouTubeAccount | null>(null);
  const [analytics, setAnalytics] = useState<YouTubeAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [datasetStats, setDatasetStats] = useState<any>(null);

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
        const aRes = await youtube.getAnalytics();
        setAnalytics(aRes);
      } catch {
        setAnalytics(null);
      }

      try {
        const ds = await youtube.getDatasetStats();
        setDatasetStats(ds);
      } catch {
        setDatasetStats(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await youtube.sync();
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
    } catch {
      // ignore
    } finally {
      setSyncing(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await youtube.exportDataset();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "aroha_youtube_dataset.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // ignore
    } finally {
      setExporting(false);
    }
  };

  const formatCompactNumber = (num: number) => {
    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(num % 1_000_000 === 0 ? 0 : 2)}M`;
    }
    if (num >= 1_000) {
      return `${(num / 1_000).toFixed(num % 1_000 === 0 ? 0 : 1)}K`;
    }
    return num.toString();
  };

  const subscribers = analytics?.summary.subscribers ?? account?.subscribers ?? 0;
  const totalViews = analytics?.summary.recent_views ?? 0;
  const avgEngagementRate = analytics?.summary.avg_engagement_rate ?? 0;
  const videosScanned = analytics?.summary.videos_scanned ?? (analytics?.videos.length || 0);

  const cards = [
    {
      label: "Subscribers",
      value: subscribers.toLocaleString(),
      icon: Users,
      sub: account ? account.username : "No channel connected",
    },
    {
      label: "Total Video Views",
      value: totalViews.toLocaleString(),
      icon: Eye,
      sub: `Across ${videosScanned} scanned videos`,
    },
    {
      label: "Avg Engagement Rate",
      value: `${avgEngagementRate}%`,
      icon: Percent,
      sub: "(Likes + Comments) / Views",
    },
    {
      label: "Videos Scanned",
      value: videosScanned.toString(),
      icon: Video,
      sub: "Audited upload items",
    },
  ];

  const videoChartData = (analytics?.videos || []).map((v) => ({
    name: v.title.length > 20 ? `${v.title.slice(0, 18)}...` : v.title,
    fullTitle: v.title,
    views: v.views,
    likes: v.likes,
    comments: v.comments,
    engagementRate: v.engagement_rate || 0,
  }));

  const historyData = analytics?.history || [];
  const subscriberValues = historyData
    .map((d) => d.subscribers)
    .filter((n): n is number => typeof n === "number");
  const minSubs = subscriberValues.length > 0 ? Math.min(...subscriberValues) : 0;
  const maxSubs = subscriberValues.length > 0 ? Math.max(...subscriberValues) : 1000;
  const padding =
    maxSubs === minSubs
      ? Math.max(1000, Math.round(maxSubs * 0.05))
      : Math.max(100, Math.round((maxSubs - minSubs) * 0.2));
  const subscriberDomain = [Math.max(0, minSubs - padding), maxSubs + padding];

  const nationalBench = datasetStats?.benchmarks?.average_engagement_rate ?? 3.84;
  const aboveBenchmark = avgEngagementRate >= nationalBench;

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            YouTube Channel Analytics
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {account
              ? `Channel telemetry and engagement metrics for ${account.channel_title || account.username} (${account.username})`
              : "Connect any public YouTube channel to view verified analytics"}
          </p>
        </div>

        {account ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors disabled:opacity-50"
            >
              <Download size={14} />
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Syncing..." : "Sync Live Data"}
            </button>
          </div>
        ) : (
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] shrink-0"
          >
            Connect Channel
          </Link>
        )}
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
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
              {loading ? "—" : card.value}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Dataset Benchmark Strip */}
      <div className="p-5 rounded-xl bg-[var(--subtle-bg)] border border-[var(--border-subtle)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                National Benchmark
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                Corpus:{" "}
                <strong className="text-[var(--text-primary)]">
                  {datasetStats?.total_records ? datasetStats.total_records.toLocaleString() : "126,226"} records
                </strong>{" "}
                ({datasetStats?.datasets?.cleaned_videos?.count ? datasetStats.datasets.cleaned_videos.count.toLocaleString() : "16,307"} Indian Videos ·{" "}
                {datasetStats?.datasets?.description_urls?.count ? datasetStats.datasets.description_urls.count.toLocaleString() : "85,419"} URLs)
              </span>
            </div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Live Channel vs. Indian YouTube Industry Average
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="text-[11px] text-[var(--text-muted)] block">
                National Avg Engagement
              </span>
              <span className="text-lg font-semibold text-[var(--text-primary)]">
                {nationalBench}%
              </span>
            </div>

            <div>
              <span className="text-[11px] text-[var(--text-muted)] block">
                Your Channel
              </span>
              <span className="text-lg font-semibold text-[var(--text-primary)]">
                {avgEngagementRate}%
              </span>
            </div>

            <div>
              <span className="text-[11px] text-[var(--text-muted)] block">
                Relative Status
              </span>
              <span
                className={`inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-md border ${
                  aboveBenchmark
                    ? "bg-[var(--card-bg)] border-[var(--border-subtle)] text-emerald-700 dark:text-emerald-400"
                    : "bg-[var(--card-bg)] border-[var(--border-subtle)] text-amber-700 dark:text-amber-400"
                }`}
              >
                {aboveBenchmark ? "Above Benchmark" : "Below Benchmark"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <BarChart2 size={16} strokeWidth={1.75} />
              Per-Video Views &amp; Engagement
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              View distribution across recently audited uploads
            </p>
          </div>

          <div className="h-72 w-full">
            {videoChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                No video data yet. Connect a channel to view video metrics.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={videoChartData} margin={{ top: 10, right: 16, bottom: 24, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis
                    dataKey="name"
                    stroke="#888888"
                    fontSize={10}
                    tickLine={false}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    allowDecimals={false}
                    tickFormatter={formatCompactNumber}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card-bg)",
                      borderColor: "var(--border-subtle)",
                      borderRadius: "8px",
                      color: "var(--text-primary)",
                      fontSize: "12px",
                    }}
                    formatter={(val: any, name: any) => [
                      name === "views" ? Number(val).toLocaleString() : `${val}%`,
                      name === "views" ? "Views" : "Engagement Rate",
                    ]}
                  />
                  <Bar dataKey="views" name="views" fill="#71717a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <TrendingUp size={16} strokeWidth={1.75} />
              Subscriber Snapshot History
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Historical subscriber counts recorded from channel scans
            </p>
          </div>

          <div className="h-72 w-full">
            {historyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                No snapshot history yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyData} margin={{ top: 10, right: 16, bottom: 24, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis
                    dataKey="date"
                    stroke="#888888"
                    fontSize={10}
                    tickLine={false}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={11}
                    tickLine={false}
                    allowDecimals={false}
                    domain={subscriberDomain}
                    tickFormatter={formatCompactNumber}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card-bg)",
                      borderColor: "var(--border-subtle)",
                      borderRadius: "8px",
                      color: "var(--text-primary)",
                      fontSize: "12px",
                    }}
                    formatter={(val: any) => [Number(val).toLocaleString(), "Subscribers"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="subscribers"
                    stroke="#71717a"
                    strokeWidth={2}
                    dot={{ fill: "#71717a", r: 3.5 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Video Performance Table */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Audited Video Performance Breakdown
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          {account
            ? `Engagement breakdown across synced videos for ${account.username}`
            : "Connect a channel to audit video performance"}
        </p>

        {(!analytics || analytics.videos.length === 0) ? (
          <p className="text-xs text-[var(--text-muted)] py-8 text-center">
            No videos synced yet.
          </p>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-medium">
                  <th className="pb-3 pl-1">Video</th>
                  <th className="pb-3 text-right">Views</th>
                  <th className="pb-3 text-right">Likes</th>
                  <th className="pb-3 text-right">Comments</th>
                  <th className="pb-3 text-right">Engagement</th>
                  <th className="pb-3 text-center">Audio Health</th>
                  <th className="pb-3 text-right pr-1">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {analytics.videos.map((vid) => {
                  const audioBroken =
                    vid.has_audio === false ||
                    /missing|loss|silent/i.test(vid.audio_status || "");
                  return (
                    <tr key={vid.id} className="hover:bg-[var(--hover-bg)] transition-colors">
                      <td className="py-3 pl-1">
                        <div className="flex items-center gap-3 max-w-md">
                          <img
                            src={vid.thumbnail}
                            alt={vid.title}
                            className="w-14 h-9 object-cover rounded border border-[var(--border-subtle)] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)] truncate" title={vid.title}>
                              {vid.title}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">
                              {vid.id}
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
                      <td className="py-3 text-right text-[var(--text-muted)]">
                        {vid.comments.toLocaleString()}
                      </td>
                      <td className="py-3 text-right font-medium text-[var(--text-primary)]">
                        {vid.engagement_rate || 0}%
                      </td>
                      <td className="py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            audioBroken
                              ? "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                              : "border-[var(--border-subtle)] bg-[var(--subtle-bg)] text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {vid.audio_status || "Audio Intact"}
                        </span>
                      </td>
                      <td className="py-3 text-right pr-1">
                        <a
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--text-primary)] font-medium hover:underline"
                        >
                          Watch <ExternalLink size={10} />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
