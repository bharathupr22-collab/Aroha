"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  youtube,
  notifications,
  type YouTubeVideo,
  type YouTubeAccount,
  type IssueNotification,
} from "@/services/api";
import {
  Scan,
  Video,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ExternalLink,
} from "lucide-react";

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
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Lip-Sync Analyzer
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {account
              ? `Automated audio-visual sync offset monitoring for ${account.channel_title || account.username} (${account.username})`
              : "Automated audio-visual drift inspection across synced YouTube uploads"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunCheck}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Checking..." : "Re-Scan Channel"}
        </button>
      </div>

      {/* Synced YouTube Uploads */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Synced YouTube Uploads — Audio-Visual Alignment
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {loading
                ? "Loading synced videos..."
                : `${driftCount} of ${videos.length} videos flagged with perceptual audio drift (> +/-${DRIFT_THRESHOLD_MS} ms)`}
            </p>
          </div>
          {driftCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 shrink-0">
              {driftCount} Drift Alert{driftCount === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {auditError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{auditError}</span>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-[var(--text-muted)] py-10 text-center">
            Loading synced YouTube uploads...
          </p>
        ) : videos.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Video size={28} className="mx-auto text-[var(--text-muted)]" />
            <p className="font-medium text-sm text-[var(--text-primary)]">
              No YouTube videos synced yet
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Connect a channel in Settings to inspect live AV synchronization across uploads.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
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
                  className={`flex flex-col sm:flex-row gap-4 p-4 rounded-lg border transition-colors ${
                    highlighted
                      ? "border-red-500 bg-red-50/30 dark:bg-red-950/20"
                      : "border-[var(--border-subtle)] bg-[var(--subtle-bg)]/40 hover:bg-[var(--hover-bg)]"
                  }`}
                >
                  <div className="relative w-32 h-20 rounded-md overflow-hidden bg-[var(--subtle-bg)] shrink-0 border border-[var(--border-subtle)]">
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] text-white font-mono">
                      {vid.duration_sec
                        ? `${Math.floor(vid.duration_sec / 60)}:${(vid.duration_sec % 60).toString().padStart(2, "0")}`
                        : "HD"}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono text-[var(--text-muted)] font-medium">
                        {vid.id}
                      </span>
                      {offset != null || vid.lipsync_deep_audited ? (
                        hasDrift ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400">
                            <AlertTriangle size={10} /> Drift Detected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border border-[var(--border-subtle)] bg-[var(--card-bg)] text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={10} /> In Sync
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--card-bg)] text-[var(--text-muted)]">
                          Stream Verified
                        </span>
                      )}
                      {vid.lipsync_deep_audited && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--card-bg)] text-[var(--text-muted)]">
                          AV Correlated
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate mt-1.5">
                      {vid.title}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                      <span className="text-[var(--text-muted)]">
                        Offset:{" "}
                        {offset != null ? (
                          <strong
                            className={`font-mono ${
                              hasDrift
                                ? "text-red-600 dark:text-red-400"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {offset > 0 ? "+" : ""}
                            {offset.toFixed(1)} ms
                          </strong>
                        ) : (
                          <span className="font-medium">Not deep-audited yet</span>
                        )}
                      </span>
                      {vid.rms_db != null && (
                        <span className="text-[var(--text-muted)]">
                          Audio RMS:{" "}
                          <strong className="font-mono text-[var(--text-primary)]">
                            {vid.rms_db.toFixed(1)} dBFS ({((vid.silence_ratio || 0) * 100).toFixed(0)}% sil.)
                          </strong>
                        </span>
                      )}
                      <span className="text-[var(--text-muted)]">
                        Audio Status:{" "}
                        <strong className="font-mono text-[var(--text-primary)]">
                          {vid.audio_status || "Audio Intact"}
                        </strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      <button
                        type="button"
                        onClick={() => handleDeepAudit(vid.id)}
                        disabled={isAuditing || scanning}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50"
                      >
                        {isAuditing ? <Loader2 size={12} className="animate-spin" /> : <Scan size={12} />}
                        {isAuditing ? "Running Deep Audit..." : "Run Deep Audit"}
                      </button>
                      <a
                        href={vid.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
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
        <div className="py-20 text-center text-xs text-[var(--text-muted)]">
          Loading Lip-Sync Analyzer...
        </div>
      }
    >
      <LipSyncContent />
    </Suspense>
  );
}
