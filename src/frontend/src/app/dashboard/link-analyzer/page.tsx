"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  instagram,
  notifications,
  links,
  type IssueNotification,
  type LinkReport,
} from "@/services/api";
import {
  Link as LinkIcon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RefreshCw,
  ExternalLink,
} from "lucide-react";

function resultBadge(result: string) {
  // Backend vocabulary (see src/types/index.ts ValidationResult):
  // a healthy link is "working", never "active".
  if (result === "working" || result === "active")
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (result === "broken")
    return "bg-red-50 text-red-700 border-red-200";
  if (result === "suspicious" || result === "unsafe")
    return "bg-amber-50 text-amber-700 border-amber-200";
  if (result === "unverified")
    return "bg-slate-100 text-slate-700 border-slate-300";
  return "bg-gray-50 text-gray-600 border-gray-200";
}

function chainDisplay(report: LinkReport): string {
  const chain = report.redirect_chain;
  const hops = Array.isArray(chain) ? chain : chain ? [chain] : [];
  if (hops.length <= 1) return "No redirects";
  return hops.join(" → ");
}

function LinkAnalyzerContent() {
  const searchParams = useSearchParams();
  const targetIssueId = searchParams.get("issue_id");

  const [reports, setReports] = useState<LinkReport[]>([]);
  const [catalogItems, setCatalogItems] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [reps, cat] = await Promise.all([
        links.getReports(0, 200),
        notifications.getCatalog("broken_link"),
      ]);
      setReports(
        [...(reps || [])].sort(
          (a, b) =>
            new Date(b.checked_at).getTime() - new Date(a.checked_at).getTime()
        )
      );
      setCatalogItems(cat || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleProfileScan = async () => {
    setScanning(true);
    try {
      await instagram.sync();
      await loadData();
    } catch {
      // ignore
    } finally {
      setScanning(false);
    }
  };

  const totalLinks = reports.length;
  const validLinks = reports.filter((r) => r.response_status === 200).length;
  const brokenLinks = reports.filter(
    (r) => r.validation_result === "broken"
  ).length;
  const unverifiedLinks = reports.filter(
    (r) => r.validation_result === "unverified"
  ).length;

  const counters = [
    { label: "Total Links Scanned", value: totalLinks, icon: LinkIcon, iconColor: "text-[#2A9D8F]" },
    { label: "Valid 200 OK Links", value: validLinks, icon: CheckCircle2, iconColor: "text-emerald-600" },
    { label: "Broken 404 / Timeout Links", value: brokenLinks, icon: AlertTriangle, iconColor: "text-red-600" },
    { label: "Unverified Links", value: unverifiedLinks, icon: HelpCircle, iconColor: "text-slate-500" },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Broken Link Analyzer
          </h1>
          <p className="text-xs text-[#636E72] mt-1">
            Bio link and Reel caption links, checked every time you run a
            profile scan.
          </p>
        </div>
        <button
          onClick={handleProfileScan}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Scanning..." : "Run Profile Scan"}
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
            <p className="mt-4 text-3xl font-bold text-[#17212B]">
              {loading ? "—" : card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Scanned links from the profile sync */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">
          Scanned Links — Bio &amp; Reel Captions
        </h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          Every link found in the synced profile, most recently checked first
        </p>

        {loading ? (
          <p className="text-xs text-[#636E72] py-10 text-center">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-[#2A9D8F]" />
            Loading scanned links...
          </p>
        ) : reports.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <CheckCircle2 size={32} className="mx-auto text-emerald-500" />
            <p className="font-bold text-sm text-[#17212B]">
              No links scanned yet
            </p>
            <p className="text-xs text-gray-400">
              Press Run Profile Scan to check the bio link and all Reel caption
              links.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto mt-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#636E72] border-b border-gray-100">
                  <th className="py-2 pr-4 font-semibold">Link</th>
                  <th className="py-2 pr-4 font-semibold">Source</th>
                  <th className="py-2 pr-4 font-semibold">HTTP</th>
                  <th className="py-2 pr-4 font-semibold">Result</th>
                  <th className="py-2 pr-4 font-semibold">Redirects</th>
                  <th className="py-2 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-gray-50 last:border-0 align-top"
                  >
                    <td className="py-3 pr-4 max-w-xs">
                      <p className="text-xs font-medium text-[#17212B] break-all">
                        {r.detected_url}
                      </p>
                      {r.final_url && r.final_url !== r.detected_url && (
                        <p className="text-[11px] text-[#636E72] break-all mt-0.5">
                          → {r.final_url}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F7F8F5] text-[#636E72] border border-gray-200">
                        {r.source_type}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs font-mono font-semibold text-[#17212B]">
                      {r.response_status ?? "—"}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${resultBadge(
                          r.validation_result
                        )}`}
                      >
                        {r.validation_result}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[11px] text-[#636E72] font-mono max-w-xs break-all">
                      {chainDisplay(r)}
                    </td>
                    <td className="py-3 text-xs text-[#636E72] whitespace-nowrap">
                      {r.response_time_ms != null
                        ? `${r.response_time_ms.toFixed(0)} ms`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Flagged broken-link issues */}
      {catalogItems.length > 0 && (
        <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
          <h2 className="text-base font-bold text-[#17212B]">
            Flagged Broken Links ({catalogItems.length})
          </h2>
          <p className="text-xs text-[#636E72] mt-0.5">
            Open alerts raised by the profile scan
          </p>
          <div className="mt-4 space-y-3">
            {catalogItems.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col sm:flex-row sm:items-center gap-2 p-4 rounded-2xl border ${
                  targetIssueId === String(item.id)
                    ? "border-[#2A9D8F] ring-2 ring-[#2A9D8F]/30"
                    : "border-gray-100"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#17212B]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#636E72] break-all mt-0.5">
                    {item.detected_url}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-1 rounded-full shrink-0 ${
                    item.is_resolved
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {item.is_resolved ? "Resolved" : "Flagged"}
                </span>
                <a
                  href={item.detected_url || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2A9D8F] hover:underline shrink-0"
                >
                  Open link <ExternalLink size={12} />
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
    <Suspense fallback={<div className="p-8 text-center"><Loader2 className="animate-spin mx-auto text-[#2A9D8F]" /></div>}>
      <LinkAnalyzerContent />
    </Suspense>
  );
}
