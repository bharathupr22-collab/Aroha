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
  Link2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ExternalLink,
  Search,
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
              statusText:
                cl.is_broken || !!matchedIssue
                  ? "Broken"
                  : cl.validation_result === "unverified"
                    ? "Unverified"
                    : "Valid",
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
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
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
  const flaggedIssues = issues.length || brokenLinks;

  const counters = [
    {
      label: "Description Links Scanned",
      value: totalLinks,
      icon: Link2,
      sub: `Across ${videos.length} videos`,
    },
    {
      label: "Healthy / Reachable",
      value: validLinks,
      icon: CheckCircle2,
      sub: "Valid or access-gated URLs",
    },
    {
      label: "Broken / Unreachable",
      value: brokenLinks,
      icon: AlertTriangle,
      sub: "Returns 404, 410, or DNS error",
    },
    {
      label: "Active Alerts",
      value: flaggedIssues,
      icon: Globe,
      sub: "Logged in notification tray",
    },
  ];

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Broken Link Analyzer
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Live HTTP health, redirect tracking, and latency metrics for outbound URLs in synced YouTube descriptions
          </p>
        </div>

        <button
          type="button"
          onClick={handleRescan}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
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

      {/* Live Single URL Validator */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Live URL Health Validator
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Check HTTP status code, final redirect target, and response latency for any URL
          </p>
        </div>

        <form onSubmit={handleCheckSingleLink} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="url"
              placeholder="https://example.com/partner-link"
              value={singleUrlInput}
              onChange={(e) => setSingleUrlInput(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-neutral-500"
            />
          </div>
          <button
            type="submit"
            disabled={checkingSingle}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
          >
            {checkingSingle ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            Validate URL
          </button>
        </form>

        {singleError && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{singleError}</span>
          </div>
        )}

        {singleResult && (
          <div className="p-3.5 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                    singleResult.is_broken
                      ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/60"
                      : "bg-[var(--card-bg)] text-emerald-700 dark:text-emerald-400 border-[var(--border-subtle)]"
                  }`}
                >
                  {singleResult.is_broken ? "Broken / Unreachable" : "Valid Link"}
                </span>
                <span className="text-xs font-mono font-semibold text-[var(--text-primary)]">
                  HTTP {singleResult.status_code ?? "DNS / Timeout"}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  · {singleResult.response_time_ms.toFixed(0)} ms
                </span>
              </div>
              <p className="text-xs text-[var(--text-primary)] break-all">{singleResult.url}</p>
              {singleResult.final_url && singleResult.final_url !== singleResult.url && (
                <p className="text-[11px] text-[var(--text-muted)] break-all">
                  Redirects to: {singleResult.final_url}
                </p>
              )}
            </div>
            <a
              href={singleResult.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] shrink-0"
            >
              Visit <ExternalLink size={12} />
            </a>
          </div>
        )}
      </div>

      {/* Extracted Description Links Table */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              YouTube Video Description Links
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Extracted URLs across connected uploads with HTTP status and response latency
            </p>
          </div>
          {linksList.length > 0 && (
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {linksList.length} links tracked
            </span>
          )}
        </div>

        {loading ? (
          <p className="text-xs text-[var(--text-muted)] py-10 text-center">
            Loading extracted description links...
          </p>
        ) : linksList.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <CheckCircle2 size={28} className="mx-auto text-emerald-600 dark:text-emerald-400" />
            <p className="font-medium text-sm text-[var(--text-primary)]">
              No URLs found in scanned video descriptions
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-medium">
                  <th className="pb-3 pl-1">URL</th>
                  <th className="pb-3">Source Video</th>
                  <th className="pb-3 text-center">HTTP Status</th>
                  <th className="pb-3 text-center">Result</th>
                  <th className="pb-3 text-right">Latency</th>
                  <th className="pb-3 text-right pr-1">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {linksList.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--hover-bg)] transition-colors">
                    <td className="py-3 pl-1 max-w-md">
                      <p className="font-medium text-[var(--text-primary)] break-all">
                        {item.url}
                      </p>
                    </td>
                    <td className="py-3 max-w-xs">
                      <p className="text-[var(--text-muted)] truncate" title={item.videoTitle}>
                        {item.videoTitle}
                      </p>
                    </td>
                    <td className="py-3 text-center font-mono font-semibold text-[var(--text-primary)]">
                      {item.statusCode ?? "—"}
                    </td>
                    <td className="py-3 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          item.isBroken
                            ? "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                            : item.statusText === "Unverified"
                              ? "border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400"
                              : "border-[var(--border-subtle)] bg-[var(--subtle-bg)] text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {item.statusText}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono text-[var(--text-muted)]">
                      {item.responseTimeMs ? `${item.responseTimeMs.toFixed(0)} ms` : "—"}
                    </td>
                    <td className="py-3 text-right pr-1">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--text-primary)] font-medium hover:underline"
                      >
                        Open <ExternalLink size={10} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Flagged Issue Cards */}
      {issues.length > 0 && (
        <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <AlertTriangle size={16} className="text-red-600 dark:text-red-400" />
            Flagged Broken Links in Descriptions ({issues.length})
          </h2>
          <div className="space-y-2.5">
            {issues.map((iss) => (
              <div
                key={iss.id}
                className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  targetIssueId === String(iss.id)
                    ? "border-red-500 bg-red-50/40 dark:bg-red-950/20"
                    : "border-[var(--border-subtle)] bg-[var(--subtle-bg)]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-xs text-red-700 dark:text-red-400">
                      {iss.title}
                    </span>
                    {iss.http_status && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 font-semibold">
                        HTTP {iss.http_status}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-primary)] mt-1 break-all font-mono">
                    {iss.detected_url}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{iss.description}</p>
                </div>
                <a
                  href={iss.detected_url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--card-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] shrink-0"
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
        <div className="p-8 text-center text-xs text-[var(--text-muted)]">
          Loading Broken Link Analyzer...
        </div>
      }
    >
      <LinkAnalyzerContent />
    </Suspense>
  );
}
