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
  AudioWaveform,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ExternalLink,
  Radio,
} from "lucide-react";

function AudioLossContent() {
  const searchParams = useSearchParams();
  const targetMediaId = searchParams.get("media_id");
  const targetIssueId = searchParams.get("issue_id");

  const [account, setAccount] = useState<YouTubeAccount | null>(null);
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [audioIssues, setAudioIssues] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [auditingId, setAuditingId] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  const isVideoSilent = (v: YouTubeVideo) =>
    v.has_audio === false || /missing|loss|silent/i.test(v.audio_status || "");

  const loadData = async () => {
    setLoading(true);
    try {
      const [acc, vids, cat] = await Promise.all([
        youtube.getAccount().catch(() => null),
        youtube.getVideos().catch(() => []),
        notifications.getCatalog("audio_loss").catch(() => []),
      ]);

      setAccount(acc);
      setVideos(vids || []);
      setAudioIssues(cat || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRescan = async () => {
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
      setAuditError(err?.message || `Failed to run deep audio audit for ${videoId}.`);
    } finally {
      setAuditingId(null);
    }
  };

  const totalVideos = videos.length;
  const silentCount = videos.filter(isVideoSilent).length;
  const intactCount = totalVideos - silentCount;

  const counters = [
    { label: "Total Videos Audited", value: totalVideos, icon: AudioWaveform },
    { label: "Audio Stream Intact", value: intactCount, icon: CheckCircle2 },
    { label: "Silent / Muted Streams", value: silentCount, icon: VolumeX },
  ];

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Audio Loss Detector
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {account
              ? `Automated acoustic RMS and silence inspection for ${account.channel_title || account.username} (${account.username})`
              : "Automated YouTube audio track presence and silence detection"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRescan}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Auditing Streams..." : "Re-Scan Audio Streams"}
        </button>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
          </div>
        ))}
      </div>

      {/* Synced YouTube Videos List */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Synced YouTube Videos — Acoustic Stream Audit
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              FFmpeg + PCM RMS analysis flags Audio Loss when silence ratio &gt;= 85% or RMS &lt; -45 dBFS
            </p>
          </div>
          {audioIssues.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 shrink-0">
              {audioIssues.length} Alert{audioIssues.length === 1 ? "" : "s"} Logged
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
            Loading synced video audio streams...
          </p>
        ) : videos.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <AudioWaveform size={28} className="mx-auto text-[var(--text-muted)]" />
            <p className="font-medium text-sm text-[var(--text-primary)]">
              No YouTube videos synced yet
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Connect a YouTube channel in Settings to inspect live audio streams.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {videos.map((vid) => {
              const isAudioIntact = !isVideoSilent(vid);
              const matchedIssue = vid.media_id
                ? audioIssues.find((iss) => iss.media_id === vid.media_id)
                : undefined;
              const highlighted =
                (targetMediaId !== null && (targetMediaId === vid.id || targetMediaId === String(vid.media_id))) ||
                (targetIssueId !== null && matchedIssue?.id === Number(targetIssueId));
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
                      {isAudioIntact ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border border-[var(--border-subtle)] bg-[var(--card-bg)] text-emerald-700 dark:text-emerald-400">
                          <AudioWaveform size={10} /> Audio Intact
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400">
                          <VolumeX size={10} /> {vid.audio_status || "Audio Loss / Silent Track"}
                        </span>
                      )}
                      {vid.audio_deep_audited && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--card-bg)] text-[var(--text-muted)]">
                          Deep RMS Audited
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate mt-1.5">
                      {vid.title}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                      <span className="text-[var(--text-muted)]">
                        RMS Level:{" "}
                        <strong
                          className={`font-mono ${
                            vid.rms_db != null && vid.rms_db < -45
                              ? "text-red-600 dark:text-red-400"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {vid.rms_db != null ? `${vid.rms_db.toFixed(1)} dBFS` : "Pending Deep Audit"}
                        </strong>
                      </span>
                      <span className="text-[var(--text-muted)]">
                        Silence Ratio:{" "}
                        <strong
                          className={`font-mono ${
                            vid.silence_ratio != null && vid.silence_ratio >= 0.85
                              ? "text-red-600 dark:text-red-400"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {vid.silence_ratio != null ? `${(vid.silence_ratio * 100).toFixed(1)}%` : "—"}
                        </strong>
                      </span>
                    </div>

                    {!isAudioIntact && (
                      <div className="mt-2.5 p-2.5 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
                        <p className="font-medium">
                          {vid.rms_db != null
                            ? `Silent Track Detected (${vid.rms_db.toFixed(1)} dBFS, ${((vid.silence_ratio || 0) * 100).toFixed(1)}% silence)`
                            : "Audio Codec Missing (acodec=none)"}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      <button
                        type="button"
                        onClick={() => handleDeepAudit(vid.id)}
                        disabled={isAuditing || scanning}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity disabled:opacity-50"
                      >
                        {isAuditing ? <Loader2 size={12} className="animate-spin" /> : <Radio size={12} />}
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

export default function AudioLossPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-xs text-[var(--text-muted)]">
          Loading Audio Loss Detector...
        </div>
      }
    >
      <AudioLossContent />
    </Suspense>
  );
}
