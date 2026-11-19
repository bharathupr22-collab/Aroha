"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  instagram,
  type AnalyticsData,
  type GrowthPoint,
  type InstagramAccount,
  type MediaItem,
} from "@/services/api";
import {
  Users,
  UserPlus,
  LayoutGrid,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { InstagramIcon } from "@/components/icons/InstagramIcon";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function AnalyticsDashboard() {
  const [account, setAccount] = useState<InstagramAccount | null>(null);
  const [growth, setGrowth] = useState<GrowthPoint[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData>({});
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const acc = await instagram.getAccount();
      setAccount(acc);
      if (acc) {
        const [gRes, aRes, mRes] = await Promise.all([
          instagram.getGrowth(),
          instagram.getAnalytics(),
          instagram.getMedia(),
        ]);
        setGrowth(gRes.data || []);
        setAnalytics(aRes || {});
        setMedia(((mRes.data || []) as MediaItem[]).filter((m) => m.media_type !== "BIO"));
      }
    } catch {
      // No IG account connected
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
      await instagram.sync();
      await loadData();
    } catch {
      // Sync error
    } finally {
      setSyncing(false);
    }
  };

  // Verified profile counts — from /instagram/analytics, never hardcoded.
  const followers = analytics.followers_count ?? growth[growth.length - 1]?.followers ?? 0;
  const following = analytics.follows_count ?? 0;
  const posts = analytics.media_count ?? media.length;

  const chartData = growth.map((g) => ({
    date: g.date,
    followers: g.followers,
  }));

  const cards = [
    { label: "Total Posts", value: posts, icon: LayoutGrid, iconColor: "text-[#E9B44C]", sub: "Reels & posts synced" },
    { label: "Total Followers", value: followers, icon: Users, iconColor: "text-[#2A9D8F]", sub: account ? `@${account.username}` : "No account connected" },
    { label: "Total Following", value: following, icon: UserPlus, iconColor: "text-[#A78BFA]", sub: "Accounts followed" },
  ];

  return (
    <div className="space-y-8">
      {/* Header / Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Instagram Analytics
          </h1>
          <p className="text-xs text-[#636E72] mt-1">
            {account
              ? `Verified profile metrics for @${account.username}`
              : "Verified profile metrics — connect an account to sync"}
          </p>
          {/* getAnalytics() flattens the raw `demo: true` to 1, so 1 means demo data. */}
          {analytics.demo === 1 && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
              Demo data — sample profile, not live Instagram numbers. Connect with a real Meta token for live metrics.
            </p>
          )}
        </div>

        {account ? (
          <button
            onClick={handleSync}
            disabled={syncing || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#2A9D8F] text-white hover:bg-[#238478] transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
            {syncing ? "Syncing..." : "Sync Now"}
          </button>
        ) : (
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors"
          >
            <InstagramIcon size={14} /> Connect Account
          </Link>
        )}
      </div>

      {/* Verified profile cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            <p className="mt-4 text-3xl font-bold text-[#17212B]">
              {loading ? "—" : card.value.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#636E72] mt-1">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Follower History — single line chart, whole numbers only */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">Follower History</h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          Verified follower snapshots from the latest syncs
        </p>
        <div className="h-72 w-full mt-6">
          {chartData.length === 0 ? (
            <p className="text-xs text-[#636E72] py-10 text-center">
              No follower history yet — press Sync Now to record a snapshot.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" />
                <XAxis
                  dataKey="date"
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  allowDecimals={false}
                  domain={[0, "dataMax + 1"]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#17212B",
                    borderRadius: "12px",
                    color: "#fff",
                    fontSize: "12px",
                    border: "none",
                  }}
                  itemStyle={{ color: "#2A9D8F" }}
                />
                <Line
                  type="monotone"
                  dataKey="followers"
                  stroke="#2A9D8F"
                  strokeWidth={3}
                  dot={{ fill: "#2A9D8F", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Synced posts table */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">Synced Posts</h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          {account
            ? `All ${media.length} synced posts for @${account.username}`
            : "Synced posts for the connected account"}
        </p>

        {media.length === 0 ? (
          <p className="text-xs text-[#636E72] py-8 text-center">
            No posts synced yet — press Sync Now to fetch the profile&apos;s posts.
          </p>
        ) : (
          <div className="overflow-x-auto mt-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#636E72] border-b border-gray-100">
                  <th className="py-2 pr-4 font-semibold">#</th>
                  <th className="py-2 pr-4 font-semibold">Post</th>
                  <th className="py-2 pr-4 font-semibold">Type</th>
                  <th className="py-2 font-semibold">Link</th>
                </tr>
              </thead>
              <tbody>
                {media.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-50 last:border-0 align-top"
                  >
                    <td className="py-3 pr-4 text-xs text-[#636E72]">{idx + 1}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-start gap-3 min-w-0">
                        {item.thumbnail_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.thumbnail_url}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover shrink-0"
                          />
                        )}
                        <p className="text-xs text-[#17212B] leading-relaxed line-clamp-2 max-w-md">
                          {item.caption || "—"}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F7F8F5] text-[#636E72] border border-gray-200">
                        {item.media_type}
                      </span>
                    </td>
                    <td className="py-3">
                      {item.permalink ? (
                        <a
                          href={item.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A9D8F] hover:underline"
                        >
                          View <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">—</span>
                      )}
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
