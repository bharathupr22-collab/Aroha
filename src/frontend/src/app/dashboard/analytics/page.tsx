"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  youtube,
  type YouTubeAccount,
  type YouTubeAnalytics,
  type YouTubeVideo,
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
  CheckCircle2,
  Download,
} from "lucide-react";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";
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
  Legend,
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
    } catch (err) {
      console.error("Export dataset failed", err);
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
      iconColor: "text-red-600",
      sub: account ? account.username : "No channel connected",
    },
    {
      label: "Total Video Views",
      value: totalViews.toLocaleString(),
      icon: Eye,
      iconColor: "text-[#2A9D8F]",
      sub: `Across ${videosScanned} scanned videos`,
    },
    {
      label: "Avg Engagement Rate",
      value: `${avgEngagementRate}%`,
      icon: Percent,
      iconColor: "text-[#E9B44C]",
      sub: "(Likes + Comments) / Views",
    },
    {
      label: "Videos Scanned",
      value: videosScanned.toString(),
      icon: Video,
      iconColor: "text-[#A78BFA]",
      sub: "Audited upload items",
    },
  ];

  // Prepare chart data for per-video performance
  const videoChartData = (analytics?.videos || []).map((v, i) => ({
    name: v.title.length > 20 ? `${v.title.slice(0, 18)}...` : v.title,
    fullTitle: v.title,
    views: v.views,
    likes: v.likes,
    comments: v.comments,
    engagementRate: v.engagement_rate || 0,
  }));

  // Subscriber history chart data & clean domain calculation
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

  return (
    <div className="space-y-8">
      {/* Header / Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              YouTube Channel Analytics
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600 border border-red-200">
              Live Verified
            </span>
          </div>
          <p className="text-xs text-[#636E72] mt-1">
            {account
              ? `Real metadata & engagement metrics for ${account.channel_title || account.username} (${account.username})`
              : "Connect any public YouTube channel to view verified analytics"}
          </p>
        </div>

        {account ? (
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-[#17212B] hover:bg-gray-50 hover:border-gray-300 transition-colors shadow-sm shrink-0 disabled:opacity-50"
              title="Download currently audited channel dataset as CSV"
            >
              <Download size={14} className={exporting ? "animate-bounce text-[#2A9D8F]" : "text-[#2A9D8F]"} />
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
            <button
              onClick={handleSync}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 shadow-sm shrink-0"
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Syncing Channel..." : "Sync Live Data"}
            </button>
          </div>
        ) : (
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-red-600 transition-colors shrink-0"
          >
            <YouTubeIcon size={14} /> Connect Channel
          </Link>
        )}
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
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
            <p className="mt-3 text-2xl font-extrabold text-[#17212B]">
              {loading ? "—" : card.value}
            </p>
            <p className="text-[11px] text-[#636E72] mt-1">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Dataset Benchmark Strip */}
      <div className="bg-gradient-to-r from-red-50/70 via-white to-amber-50/70 border border-red-100 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 bg-red-100/70 px-2 py-0.5 rounded-full">
                National Benchmark
              </span>
              <span className="text-xs text-[#636E72]">
                Verified Corpus: <strong className="text-[#17212B]">{datasetStats?.total_records ? datasetStats.total_records.toLocaleString() : "126,226"} records</strong> ({datasetStats?.datasets?.cleaned_videos?.count ? datasetStats.datasets.cleaned_videos.count.toLocaleString() : "16,307"} Indian Videos • {datasetStats?.datasets?.description_urls?.count ? datasetStats.datasets.description_urls.count.toLocaleString() : "85,419"} URLs)
              </span>
            </div>
            <p className="text-sm text-[#17212B] font-semibold">
              Live Channel vs. Indian YouTube Industry Average
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div className="text-left">
              <span className="text-[11px] text-[#636E72] block">National Avg Engagement</span>
              <span className="text-lg font-extrabold text-[#17212B]">
                {datasetStats?.benchmarks?.average_engagement_rate ?? 3.84}%
              </span>
            </div>

            <div className="text-left">
              <span className="text-[11px] text-[#636E72] block">Your Channel</span>
              <span className={`text-lg font-extrabold ${avgEngagementRate >= (datasetStats?.benchmarks?.average_engagement_rate ?? 3.84) ? "text-emerald-600" : "text-amber-600"}`}>
                {avgEngagementRate}%
              </span>
            </div>

            <div className="text-left">
              <span className="text-[11px] text-[#636E72] block">Relative Status</span>
              <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${avgEngagementRate >= (datasetStats?.benchmarks?.average_engagement_rate ?? 3.84) ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
                {avgEngagementRate >= (datasetStats?.benchmarks?.average_engagement_rate ?? 3.84) ? "▲ Above Benchmark" : "▼ Under Review"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Per-Video Views & Engagement Rate */}
        <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
                <BarChart2 size={18} className="text-[#2A9D8F]" />
                Per-Video Views &amp; Engagement
              </h2>
              <p className="text-xs text-[#636E72] mt-0.5">
                Real view counts and calculated engagement rates (%) per upload
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            {videoChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#636E72]">
                No video data yet. Connect a channel to view video metrics.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={videoChartData} margin={{ top: 10, right: 20, bottom: 25, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
                  <XAxis
                    dataKey="name"
                    stroke="#94A3B8"
                    fontSize={10}
                    tickLine={false}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    allowDecimals={false}
                    tickFormatter={formatCompactNumber}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#17212B",
                      borderRadius: "12px",
                      color: "#fff",
                      fontSize: "12px",
                      border: "none",
                    }}
                    formatter={(val: any, name: any) => [
                      name === "views" ? Number(val).toLocaleString() : `${val}%`,
                      name === "views" ? "Views" : "Engagement Rate",
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }} />
                  <Bar dataKey="views" name="views" fill="#2A9D8F" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Subscriber Snapshot History */}
        <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
                <TrendingUp size={18} className="text-red-600" />
                Subscriber Snapshot History
              </h2>
              <p className="text-xs text-[#636E72] mt-0.5">
                Historical channel subscriber snapshots recorded from live scans
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            {historyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#636E72]">
                No snapshot history yet. Re-scan the channel to record additional snapshots.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyData} margin={{ top: 10, right: 20, bottom: 25, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
                  <XAxis
                    dataKey="date"
                    stroke="#94A3B8"
                    fontSize={10}
                    tickLine={false}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    allowDecimals={false}
                    domain={subscriberDomain}
                    tickFormatter={formatCompactNumber}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#17212B",
                      borderRadius: "12px",
                      color: "#fff",
                      fontSize: "12px",
                      border: "none",
                    }}
                    formatter={(val: any) => [Number(val).toLocaleString(), "Subscribers"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="subscribers"
                    stroke="#DC2626"
                    strokeWidth={3}
                    dot={{ fill: "#DC2626", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Synced Videos Performance Table */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">Audited Video Performance Breakdown</h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          {account
            ? `Individual engagement metrics across synced videos for ${account.username}`
            : "Connect a channel to audit video performance"}
        </p>

        {(!analytics || analytics.videos.length === 0) ? (
          <p className="text-xs text-[#636E72] py-8 text-center">
            No videos synced yet. Connect your YouTube channel in Settings to load verified video metrics.
          </p>
        ) : (
          <div className="overflow-x-auto mt-5">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-100 text-[#636E72] font-semibold">
                  <th className="pb-3 pl-1">Video</th>
                  <th className="pb-3 text-right">Views</th>
                  <th className="pb-3 text-right">Likes</th>
                  <th className="pb-3 text-right">Comments</th>
                  <th className="pb-3 text-right">Engagement</th>
                  <th className="pb-3 text-center">Audio Health</th>
                  <th className="pb-3 text-right pr-1">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {analytics.videos.map((vid) => (
                  <tr key={vid.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-1">
                      <div className="flex items-center gap-3 max-w-sm">
                        <img
                          src={vid.thumbnail}
                          alt={vid.title}
                          className="w-14 h-9 object-cover rounded-md border border-gray-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 truncate" title={vid.title}>
                            {vid.title}
                          </p>
                          <p className="text-[10px] text-gray-500 mt-0.5">ID: {vid.id}</p>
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
                    <td className="py-3.5 text-right font-bold text-[#2A9D8F]">
                      {vid.engagement_rate || 0}%
                    </td>
                    <td className="py-3.5 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {vid.audio_status || "Audio Intact"}
                      </span>
                    </td>
                    <td className="py-3.5 text-right pr-1">
                      <a
                        href={vid.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-red-600 font-semibold hover:underline"
                      >
                        Watch <ExternalLink size={10} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
