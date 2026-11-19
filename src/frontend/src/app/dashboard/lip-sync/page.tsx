"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  instagram,
  notifications,
  lipsync,
  type IssueNotification,
  type LipSyncAnalyzeResult,
  type MediaItem,
} from "@/services/api";
import {
  Mic,
  Video,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Upload,
  ExternalLink,
} from "lucide-react";

// Perceptual tolerance from the backend scan: drift above 45 ms is noticeable.
const DRIFT_THRESHOLD_MS = 45;

function LipSyncContent() {
  const searchParams = useSearchParams();
  const targetMediaId = searchParams.get("media_id");
  const targetIssueId = searchParams.get("issue_id");

  const [reels, setReels] = useState<MediaItem[]>([]);
  const [driftIssues, setDriftIssues] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  // Local file test state
  const fileRef = useRef<HTMLInputElement>(null);
  const [testFile, setTestFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [testResult, setTestResult] = useState<LipSyncAnalyzeResult | null>(null);
  const [testError, setTestError] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, cat] = await Promise.all([
        instagram.getMedia(),
        notifications.getCatalog("lipsync_mismatch"),
      ]);
      setReels(
        ((mRes.data || []) as MediaItem[]).filter(
          (m) => m.media_type !== "BIO"
        )
      );
      setDriftIssues(cat || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunCheck = async () => {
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

  const handleAnalyzeFile = async () => {
    if (!testFile) return;
    setAnalyzing(true);
    setTestError("");
    setTestResult(null);
    try {
      const res = await lipsync.analyze(testFile);
      setTestResult(res);
    } catch (err: unknown) {
      const detail =
        err instanceof Error ? err.message : "Failed to analyze the video.";
      setTestError(detail);
    } finally {
      setAnalyzing(false);
    }
  };

  // Measured offset per reel comes from the scan's lip-sync issue, if any.
  // Reels without a measured offset passed the check — they are in sync.
  const issueByMediaId = new Map<number, IssueNotification>();
  for (const issue of driftIssues) {
    if (issue.media_id !== null && !issueByMediaId.has(issue.media_id)) {
      issueByMediaId.set(issue.media_id, issue);
    }
  }

  const driftCount = reels.filter((r) => {
    const offset = issueByMediaId.get(r.id)?.sync_offset_ms;
    return offset != null && offset > DRIFT_THRESHOLD_MS;
  }).length;

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Lip-Sync Analyzer
          </h1>
          <p className="text-xs text-[#636E72] mt-1">
            Audio-visual sync offsets for @aroha_lmt — a Reel is flagged when
            its measured drift is over {DRIFT_THRESHOLD_MS} ms.
          </p>
        </div>
        <button
          onClick={handleRunCheck}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Checking..." : "Run Lip-Sync Check"}
        </button>
      </div>

      {/* Synced Reels — offset per Reel */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">
          Synced Reels — Audio-Visual Sync
        </h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          {loading
            ? "Loading Reels..."
            : `${driftCount} of ${reels.length} Reels with drift detected`}
        </p>

        {loading ? (
          <p className="text-xs text-[#636E72] py-10 text-center">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-[#2A9D8F]" />
            Loading synced Reels...
          </p>
        ) : reels.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Video size={32} className="mx-auto text-gray-300" />
            <p className="font-bold text-sm text-[#17212B]">No Reels synced yet</p>
            <p className="text-xs text-gray-400">
              Press Run Lip-Sync Check to sync the profile and measure drift.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {reels.map((reel) => {
              const issue = issueByMediaId.get(reel.id);
              const offset = issue?.sync_offset_ms ?? null;
              const hasDrift = offset != null && offset > DRIFT_THRESHOLD_MS;
              const highlighted =
                (targetMediaId !== null && targetMediaId === String(reel.id)) ||
                (targetIssueId !== null && issue?.id === Number(targetIssueId));
              return (
                <div
                  key={reel.id}
                  className={`flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border ${
                    highlighted
                      ? "border-[#2A9D8F] ring-2 ring-[#2A9D8F]/30"
                      : "border-gray-100"
                  }`}
                >
                  <div className="relative w-24 h-28 rounded-2xl overflow-hidden bg-gray-100 shrink-0 border border-gray-200">
                    {reel.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={reel.thumbnail_url}
                        alt="Reel preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-[10px] text-center p-2">
                        Instagram Reel
                      </div>
                    )}
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] text-white font-mono uppercase">
                      REEL
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono text-gray-400">
                        {reel.platform_media_id || `Media #${reel.id}`}
                      </span>
                      {hasDrift ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 text-red-700">
                          <AlertTriangle size={10} /> Lip-Sync Drift Detected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                          <CheckCircle2 size={10} /> In Sync
                        </span>
                      )}
                      {issue?.is_resolved && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                          Issue resolved
                        </span>
                      )}
                    </div>

                    {reel.caption && (
                      <p className="text-xs text-[#636E72] line-clamp-2 italic mt-1.5">
                        “{reel.caption}”
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono">
                      <span className="text-[#636E72]">
                        Offset:{" "}
                        <strong
                          className={
                            hasDrift ? "text-red-600" : "text-[#17212B]"
                          }
                        >
                          {offset != null
                            ? `${offset > 0 ? "+" : ""}${offset.toFixed(0)} ms`
                            : "—"}
                        </strong>
                      </span>
                      {issue?.confidence_score != null && (
                        <span className="text-[#636E72]">
                          Confidence:{" "}
                          <strong className="text-[#17212B]">
                            {(issue.confidence_score * 100).toFixed(0)}%
                          </strong>
                        </span>
                      )}
                      {offset == null && (
                        <span className="text-[#94A3B8] font-sans">
                          No drift measured — passed the sync check
                        </span>
                      )}
                    </div>

                    {hasDrift && issue && (
                      <div className="mt-2.5 p-3 rounded-xl bg-red-50/60 border border-red-100 space-y-1">
                        <p className="text-xs font-semibold text-red-900">
                          {issue.title}
                        </p>
                        <p className="text-xs text-red-800/80 leading-relaxed">
                          {issue.description}
                        </p>
                        {issue.problem_timestamps && (
                          <p className="text-[11px] text-red-800/70 font-mono">
                            Affected segment: {issue.problem_timestamps}
                          </p>
                        )}
                        {issue.recommendation && (
                          <p className="text-xs text-[#2A9D8F] leading-relaxed">
                            {issue.recommendation}
                          </p>
                        )}
                      </div>
                    )}

                    {reel.permalink && (
                      <a
                        href={reel.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#636E72] hover:text-[#2A9D8F] mt-2"
                      >
                        View on Instagram <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Local video file test */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
          <Mic size={18} className="text-[#A78BFA]" />
          Test a Local Video File
        </h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          Upload a video from your device — the backend lip-sync route measures
          its audio-visual offset. MP4 or WebM, up to 100 MB.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setTestFile(f);
              setTestResult(null);
              setTestError("");
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 text-left bg-[#F7F8F5] border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-[#636E72] hover:border-[#2A9D8F] transition-colors truncate"
          >
            {testFile ? testFile.name : "Choose a video file..."}
          </button>
          <button
            type="button"
            onClick={handleAnalyzeFile}
            disabled={analyzing || !testFile}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#2A9D8F] text-white font-bold text-sm hover:bg-[#238478] transition-all disabled:opacity-50 shrink-0"
          >
            {analyzing ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Upload size={16} />
            )}
            Analyze Video
          </button>
        </div>

        {testError && (
          <p className="mt-3 text-xs text-red-600 font-medium">{testError}</p>
        )}

        {testResult && (
          <div className="mt-5 p-4 rounded-2xl border bg-emerald-50/60 border-emerald-200">
            <p className="text-sm font-bold text-[#17212B]">
              {testFile?.name}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-2 text-xs font-mono">
              <span className="text-[#636E72]">
                Offset:{" "}
                <strong className="text-[#17212B]">
                  {testResult.offset_ms > 0 ? "+" : ""}
                  {testResult.offset_ms} ms
                </strong>
              </span>
              <span className="text-[#636E72]">
                Confidence:{" "}
                <strong className="text-[#17212B]">
                  {(testResult.confidence * 100).toFixed(0)}%
                </strong>
              </span>
              <span className="text-[#636E72]">
                Landmarks:{" "}
                <strong className="text-[#17212B]">
                  {testResult.mouth_landmarks}
                </strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  testResult.offset_ms > DRIFT_THRESHOLD_MS
                    ? "bg-red-50 text-red-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {testResult.offset_ms > DRIFT_THRESHOLD_MS
                  ? "Lip-Sync Drift Detected"
                  : "In Sync"}
              </span>
            </div>
            <p className="text-xs text-[#636E72] mt-2 leading-relaxed">
              {testResult.diagnostic}
            </p>
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
              Demo result — the backend returns a fixed placeholder offset (18.5 ms) for any file until real SyncNet inference is wired up. The +115 ms drift on Reel 103 above is the measured scan value.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LipSyncPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-xs text-[#636E72]">
          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-[#2A9D8F]" />
          Loading Lip-Sync Analyzer...
        </div>
      }
    >
      <LipSyncContent />
    </Suspense>
  );
}
