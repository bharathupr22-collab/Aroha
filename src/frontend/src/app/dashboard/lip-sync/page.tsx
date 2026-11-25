"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  youtube,
  notifications,
  lipsync,
  type YouTubeVideo,
  type YouTubeAccount,
  type IssueNotification,
  type LipSyncAnalyzeResult,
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
  Sliders,
} from "lucide-react";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";

const DRIFT_THRESHOLD_MS = 45;

function LipSyncContent() {
  const searchParams = useSearchParams();
  const targetMediaId = searchParams.get("media_id");
  const targetIssueId = searchParams.get("issue_id");

  const [account, setAccount] = useState<YouTubeAccount | null>(null);
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [driftIssues, setDriftIssues] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  // Local file test state
  const fileRef = useRef<HTMLInputElement>(null);
  const [testFile, setTestFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [testResult, setTestResult] = useState<LipSyncAnalyzeResult | null>(null);
  const [testError, setTestError] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [acc, vids, cat] = await Promise.all([
        youtube.getAccount().catch(() => null),
        youtube.getVideos().catch(() => []),
        notifications.getCatalog("lipsync_mismatch").catch(() => []),
      ]);
      setAccount(acc);
      setVideos(vids || []);
      setDriftIssues(cat || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunCheck = async () => {
    setScanning(true);
    setAuditError(null);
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

  const handleDeepAudit = async (videoId: string) => {
    setAuditingId(videoId);
    setAuditError(null);
    try {
      await youtube.deepAudit(videoId);
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aroha:notifications-updated"));
      }
    } catch (err: any) {
      setAuditError(err?.message || `Failed to run deep lip-sync audit for ${videoId}.`);
    } finally {
      setAuditingId(null);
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

  const issueByMediaId = new Map<number, IssueNotification>();
  for (const issue of driftIssues) {
    if (issue.media_id !== null && !issueByMediaId.has(issue.media_id)) {
      issueByMediaId.set(issue.media_id, issue);
    }
  }

  const driftCount = videos.filter((v) => {
    const offset = v.offset_ms ?? (v.media_id ? issueByMediaId.get(v.media_id)?.sync_offset_ms : null);
    return (
      v.lipsync_status === "Drift Detected" ||
      (offset != null && Math.abs(offset) > DRIFT_THRESHOLD_MS)
    );
  }).length;

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              Lip-Sync Analyzer
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
              AV Synchronization
            </span>
          </div>
          <p className="text-xs text-[#636E72] mt-1">
            {account
              ? `Audio-visual sync offset monitoring for ${account.channel_title || account.username} (${account.username})`
              : "Detect and analyze audio-video drift across YouTube uploads and local video files"}
          </p>
        </div>
        <button
          onClick={handleRunCheck}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 shrink-0 shadow-sm"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Checking..." : "Re-Scan Channel"}
        </button>
      </div>

      {/* Local Video File Test */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
            <Upload size={18} className="text-[#2A9D8F]" />
            Test Local Video File
          </h2>
          <p className="text-xs text-[#636E72] mt-0.5">
            Upload any local MP4 or WebM video file to test audio-visual lip-synchronization offset in milliseconds
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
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
            className="flex-1 text-left bg-[#F7F8F5] border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-[#636E72] hover:border-[#2A9D8F] transition-colors truncate"
          >
            {testFile ? testFile.name : "Choose a video file (MP4, WebM)..."}
          </button>
          <button
            type="button"
            onClick={handleAnalyzeFile}
            disabled={analyzing || !testFile}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#17212B] text-white font-bold text-xs hover:bg-[#2A9D8F] transition-all disabled:opacity-50 shrink-0"
          >
            {analyzing ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Upload size={15} />
            )}
            Analyze Video Drift
          </button>
        </div>

        {testError && (
          <p className="text-xs text-red-600 font-medium">{testError}</p>
        )}

        {testResult && (
          <div className="p-4 rounded-2xl border bg-emerald-50/60 border-emerald-200 space-y-2">
            <p className="text-xs font-bold text-[#17212B]">
              {testFile?.name}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono">
              <span className="text-[#636E72]">
                Offset:{" "}
                <strong className={testResult.offset_ms > DRIFT_THRESHOLD_MS ? "text-red-600" : "text-[#17212B]"}>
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
                Landmarks Detected:{" "}
                <strong className="text-[#17212B]">{testResult.mouth_landmarks}</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  testResult.offset_ms > DRIFT_THRESHOLD_MS
                    ? "bg-red-50 text-red-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {testResult.offset_ms > DRIFT_THRESHOLD_MS ? "Drift Noticeable" : "Synchronized"}
              </span>
            </div>
            <p className="text-xs text-gray-700">{testResult.diagnostic}</p>
          </div>
        )}
      </div>

      {/* Synced YouTube Videos — Audio-Visual Status */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">
          Synced YouTube Uploads — Audio-Visual Alignment
        </h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          {loading
            ? "Loading synced videos..."
            : `${driftCount} of ${videos.length} videos flagged with perceptual audio drift (> +/-${DRIFT_THRESHOLD_MS} ms)`}
        </p>

        {auditError && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-red-600" />
            <span>{auditError}</span>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-[#636E72] py-10 text-center">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-red-600" />
            Loading synced YouTube uploads...
          </p>
        ) : videos.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Video size={32} className="mx-auto text-gray-300" />
            <p className="font-bold text-sm text-[#17212B]">No YouTube videos synced yet</p>
            <p className="text-xs text-gray-400">
              Connect a channel in Settings to inspect live AV synchronization across uploads.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {videos.map((vid) => {
              const issue = vid.media_id ? issueByMediaId.get(vid.media_id) : undefined;
              const offset = vid.offset_ms ?? issue?.sync_offset_ms ?? null;
              const hasDrift =
                vid.lipsync_status === "Drift Detected" ||
                (offset != null && Math.abs(offset) > DRIFT_THRESHOLD_MS);
              const highlighted =
                (targetMediaId !== null && (targetMediaId === vid.id || targetMediaId === String(vid.media_id))) ||
                (targetIssueId !== null && issue?.id === Number(targetIssueId));
              const isAuditing = auditingId === vid.id;

              return (
                <div
                  key={vid.id}
                  className={`flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border ${
                    highlighted
                      ? "border-[#2A9D8F] ring-2 ring-[#2A9D8F]/30"
                      : "border-gray-100 hover:border-gray-200"
                  } transition-colors`}
                >
                  <div className="relative w-28 h-20 rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-gray-200">
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] text-white font-mono">
                      {vid.duration_sec ? `${Math.floor(vid.duration_sec / 60)}:${(vid.duration_sec % 60).toString().padStart(2, "0")}` : "HD"}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono text-gray-500 font-bold">
                        {vid.id}
                      </span>
                      {offset != null || vid.lipsync_deep_audited ? (
                        hasDrift ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 text-red-700 border border-red-200">
                            <AlertTriangle size={10} /> Drift Detected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={10} /> In Sync
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                          <CheckCircle2 size={10} /> Stream Verified
                        </span>
                      )}
                      {vid.lipsync_deep_audited && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          <Sliders size={10} /> AV Correlated
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-[#17212B] truncate mt-1">
                      {vid.title}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                      <span className="text-[#636E72]">
                        Offset:{" "}
                        {offset != null ? (
                          <strong className={`font-mono ${hasDrift ? "text-red-600" : "text-[#17212B]"}`}>
                            {offset > 0 ? "+" : ""}{offset.toFixed(1)} ms
                          </strong>
                        ) : (
                          <span className="text-gray-500 font-medium">
                            Not deep-audited yet
                          </span>
                        )}
                      </span>
                      {vid.rms_db != null && (
                        <span className="text-[#636E72]">
                          Audio RMS:{" "}
                          <strong className="text-gray-900 font-mono">
                            {vid.rms_db.toFixed(1)} dBFS ({((vid.silence_ratio || 0) * 100).toFixed(0)}% sil.)
                          </strong>
                        </span>
                      )}
                      <span className="text-[#636E72]">
                        Audio Status:{" "}
                        <strong className="text-gray-900 font-mono">{vid.audio_status || "Audio Intact"}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-2.5">
                      <button
                        type="button"
                        onClick={() => handleDeepAudit(vid.id)}
                        disabled={isAuditing || scanning}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors disabled:opacity-50"
                      >
                        {isAuditing ? <Loader2 size={12} className="animate-spin" /> : <Mic size={12} />}
                        {isAuditing ? "Running Deep Audit..." : "Run Deep Audit"}
                      </button>
                      <a
                        href={vid.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                      >
                        Watch on YouTube <ExternalLink size={10} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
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
          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-red-600" />
          Loading Lip-Sync Analyzer...
        </div>
      }
    >
      <LipSyncContent />
    </Suspense>
  );
}
