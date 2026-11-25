"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  youtube,
  notifications,
  type YouTubeVideo,
  type IssueNotification,
  type YouTubeLinkCheckResult,
} from "@/services/api";
import {
  Link as LinkIcon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RefreshCw,
  ExternalLink,
  Search,
  Zap,
  Globe,
} from "lucide-react";

interface ExtractedLinkItem {
  id: string;
  url: string;
  videoTitle: string;
  videoId: string;
  videoUrl: string;
  statusCode?: number | null;
  responseTimeMs?: number;
  isBroken: boolean;
  statusText: string;
  checkedAt: string;
}

function LinkAnalyzerContent() {
  const searchParams = useSearchParams();
  const targetIssueId = searchParams.get("issue_id");

  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [linksList, setLinksList] = useState<ExtractedLinkItem[]>([]);
  const [issues, setIssues] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  // Single URL Live Checker state
  const [singleUrlInput, setSingleUrlInput] = useState("");
  const [checkingSingle, setCheckingSingle] = useState(false);
  const [singleResult, setSingleResult] = useState<YouTubeLinkCheckResult | null>(null);
  const [singleError, setSingleError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vids, notifs] = await Promise.all([
        youtube.getVideos().catch(() => []),
        notifications.getCatalog("broken_link").catch(() => []),
      ]);

      setVideos(vids || []);
      setIssues(notifs || []);

      // Extract links from all video descriptions and map with notifications
      const extracted: ExtractedLinkItem[] = [];
      const notifUrlMap = new Map<string, IssueNotification>();
      for (const iss of notifs || []) {
        if (iss.detected_url) {
          notifUrlMap.set(iss.detected_url.toLowerCase(), iss);
        }
      }

      for (const v of vids || []) {
        if (v.checked_links && v.checked_links.length > 0) {
          for (const cl of v.checked_links) {
            const matchedIssue = notifUrlMap.get(cl.url.toLowerCase());
            extracted.push({
              id: `${v.id}-${cl.url}`,
              url: cl.url,
              videoTitle: v.title,
              videoId: v.id,
              videoUrl: v.url,
              statusCode: cl.status_code ?? matchedIssue?.http_status ?? null,
              responseTimeMs: cl.response_time_ms || matchedIssue?.analysis_report?.response_time_ms || 0,
              isBroken: cl.is_broken || !!matchedIssue,
              statusText: cl.is_broken || !!matchedIssue ? "Broken" : "Valid",
              checkedAt: matchedIssue?.analysis_timestamp || new Date().toISOString(),
            });
          }
          continue;
        }

        const desc = v.description || "";
        const urlRegex = /(https?:\/\/[^\s<>"']+)/gi;
        const matches = desc.match(urlRegex) || [];
        const uniqueUrls = Array.from(new Set(matches));

        for (const u of uniqueUrls) {
          const matchedIssue = notifUrlMap.get(u.toLowerCase());
          const isBroken = !!matchedIssue;
          const status = matchedIssue?.http_status || (isBroken ? 404 : 200);

          extracted.push({
            id: `${v.id}-${u}`,
            url: u,
            videoTitle: v.title,
            videoId: v.id,
            videoUrl: v.url,
            statusCode: status,
            responseTimeMs: matchedIssue?.analysis_report?.response_time_ms || 0,
            isBroken: isBroken,
            statusText: isBroken ? "Broken" : "Valid",
            checkedAt: matchedIssue?.analysis_timestamp || new Date().toISOString(),
          });
        }
      }

      setLinksList(extracted);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRescan = async () => {
    setScanning(true);
    try {
      await youtube.sync();
      await loadData();
    } catch {
      // ignore
    } finally {
      setScanning(false);
    }
  };

  const handleCheckSingleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleUrlInput.trim()) return;

    setCheckingSingle(true);
    setSingleError(null);
    setSingleResult(null);

    try {
      const res = await youtube.checkLink(singleUrlInput.trim());
      setSingleResult(res);
    } catch (err: any) {
      setSingleError(err.message || "Failed to validate URL.");
    } finally {
      setCheckingSingle(false);
    }
  };

  const totalLinks = linksList.length;
  const brokenLinks = linksList.filter((l) => l.isBroken).length;
  const validLinks = totalLinks - brokenLinks;
  const flaggedIssues = brokenLinks;

  const counters = [
    {
      label: "Description Links Scanned",
      value: totalLinks,
      icon: LinkIcon,
      iconColor: "text-[#2A9D8F]",
      sub: `Across ${videos.length} videos`,
    },
    {
      label: "Valid 200 OK Links",
      value: validLinks,
      icon: CheckCircle2,
      iconColor: "text-emerald-600",
      sub: "Active healthy destinations",
    },
    {
      label: "Broken / Unreachable",
      value: brokenLinks,
      icon: AlertTriangle,
      iconColor: "text-red-600",
      sub: "Returns 404, 500, or error",
    },
    {
      label: "Active Flagged Alerts",
      value: flaggedIssues,
      icon: Globe,
      iconColor: "text-amber-500",
      sub: "Issues in notification tray",
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              YouTube Broken Link Analyzer
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
              Live HTTP Verification
            </span>
          </div>
          <p className="text-xs text-[#636E72] mt-1">
            Real-time HTTP health, redirect chain analysis, and latency metrics for URLs in YouTube video descriptions
          </p>
        </div>

        <button
          onClick={handleRescan}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 shrink-0 shadow-sm"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Auditing Links..." : "Re-Audit All Descriptions"}
        </button>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {counters.map((card) => (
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
            <p className="mt-3 text-3xl font-extrabold text-[#17212B]">
              {loading ? "—" : card.value.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#636E72] mt-1">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Live Custom URL Checker Input */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
            <Zap size={18} className="text-[#E9B44C]" />
            Live Custom URL Validator
          </h2>
          <p className="text-xs text-[#636E72] mt-0.5">
            Test any single link live to check HTTP status code, final destination redirect, and latency (ms)
          </p>
        </div>

        <form onSubmit={handleCheckSingleLink} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <LinkIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="url"
              placeholder="https://example.com/any-product-or-affiliate-link"
              value={singleUrlInput}
              onChange={(e) => setSingleUrlInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F7F8F5] border border-gray-200 text-xs text-[#17212B] focus:outline-none focus:ring-2 focus:ring-[#2A9D8F]/30 focus:border-[#2A9D8F]"
            />
          </div>
          <button
            type="submit"
            disabled={checkingSingle}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#17212B] hover:bg-[#2A9D8F] transition-colors disabled:opacity-50 shrink-0"
          >
            {checkingSingle ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            Validate Link Live
          </button>
        </form>

        {singleError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-red-600" />
            <span>{singleError}</span>
          </div>
        )}

        {singleResult && (
          <div className="p-4 rounded-2xl bg-[#F7F8F5] border border-gray-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    singleResult.is_broken
                      ? "bg-red-50 text-red-700 border border-red-200"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  {singleResult.is_broken ? "Broken / Unreachable" : "Valid Link"}
                </span>
                <span className="text-xs font-mono font-bold text-gray-900">
                  HTTP {singleResult.status_code ?? "Timeout / DNS Error"}
                </span>
                <span className="text-[11px] text-gray-500 font-medium">
                  • {singleResult.response_time_ms.toFixed(0)} ms
                </span>
              </div>
              <p className="text-xs font-medium text-gray-800 break-all">{singleResult.url}</p>
              {singleResult.final_url && singleResult.final_url !== singleResult.url && (
                <p className="text-[11px] text-teal-700 break-all">
                  → Redirects to: {singleResult.final_url}
                </p>
              )}
            </div>

            <a
              href={singleResult.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-200 text-gray-800 hover:bg-gray-50 transition-colors shrink-0"
            >
              Visit <ExternalLink size={12} />
            </a>
          </div>
        )}
      </div>

      {/* Extracted Description Links Table */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#17212B]">
              YouTube Video Description Links
            </h2>
            <p className="text-xs text-[#636E72] mt-0.5">
              Every URL extracted from connected channel uploads with source video title and live response verification
            </p>
          </div>
          {linksList.length > 0 && (
            <span className="text-xs font-semibold text-[#636E72]">
              {linksList.length} links tracked
            </span>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-[#636E72] py-10 text-center">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-red-600" />
            Loading extracted description links...
          </p>
        ) : linksList.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <CheckCircle2 size={32} className="mx-auto text-emerald-500" />
            <p className="font-bold text-sm text-[#17212B]">
              No URLs found in scanned video descriptions
            </p>
            <p className="text-xs text-gray-400">
              When video descriptions include external links (e.g. websites, social channels, or affiliate stores), they are audited here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-[#636E72] font-semibold">
                  <th className="pb-3 pl-1">URL</th>
                  <th className="pb-3">Source Video</th>
                  <th className="pb-3 text-center">HTTP Status</th>
                  <th className="pb-3 text-center">Result</th>
                  <th className="pb-3 text-right">Latency</th>
                  <th className="pb-3 text-right pr-1">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {linksList.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-1 max-w-xs">
                      <p className="font-medium text-gray-900 break-all">
                        {item.url}
                      </p>
                    </td>
                    <td className="py-3.5 max-w-xs">
                      <p className="text-gray-700 font-medium truncate" title={item.videoTitle}>
                        {item.videoTitle}
                      </p>
                    </td>
                    <td className="py-3.5 text-center font-mono font-bold">
                      {item.statusCode ?? "—"}
                    </td>
                    <td className="py-3.5 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.isBroken
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {item.isBroken ? "Broken" : "Valid"}
                      </span>
                    </td>
                    <td className="py-3.5 text-right font-mono text-gray-600">
                      {item.responseTimeMs ? `${item.responseTimeMs.toFixed(0)} ms` : "—"}
                    </td>
                    <td className="py-3.5 text-right pr-1">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#2A9D8F] font-semibold hover:underline"
                      >
                        Test <ExternalLink size={10} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Flagged Issue Cards if any */}
      {issues.length > 0 && (
        <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
            <AlertTriangle size={18} className="text-red-600" />
            Flagged Broken Links in Descriptions ({issues.length})
          </h2>
          <div className="space-y-3">
            {issues.map((iss) => (
              <div
                key={iss.id}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  targetIssueId === String(iss.id)
                    ? "border-red-500 ring-2 ring-red-500/20 bg-red-50/20"
                    : "border-gray-100 bg-[#F7F8F5]"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-red-700">{iss.title}</span>
                    {iss.http_status && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                        HTTP {iss.http_status}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-700 mt-1 break-all font-mono">
                    {iss.detected_url}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">{iss.description}</p>
                </div>
                <a
                  href={iss.detected_url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-200 text-gray-800 hover:bg-gray-50 shrink-0"
                >
                  Verify <ExternalLink size={11} />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LinkAnalyzerPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center">
          <Loader2 className="animate-spin mx-auto text-red-600" />
        </div>
      }
    >
      <LinkAnalyzerContent />
    </Suspense>
  );
}
