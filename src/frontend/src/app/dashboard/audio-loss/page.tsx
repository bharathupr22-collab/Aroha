"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  youtube,
  notifications,
  audio,
  type YouTubeVideo,
  type YouTubeAccount,
  type IssueNotification,
  type AudioAnalyzeResult,
} from "@/services/api";
import {
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ExternalLink,
  Upload,
  Radio,
  FileAudio,
} from "lucide-react";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";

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

  // Local audio file testing state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<AudioAnalyzeResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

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

  const handleAnalyzeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setUploadError(null);
    setUploadResult(null);

    try {
      const res = await audio.analyze(selectedFile);
      setUploadResult(res);
    } catch (err: any) {
      setUploadError(err.message || "Failed to analyze audio file. WAV or MP4 audio recommended.");
    } finally {
      setUploading(false);
    }
  };

  const totalVideos = videos.length;
  const silentCount = videos.filter(isVideoSilent).length;
  const intactCount = totalVideos - silentCount;

  const counters = [
    { label: "Total Videos Audited", value: totalVideos, icon: Volume2, iconColor: "text-red-600" },
    { label: "Audio Stream Intact", value: intactCount, icon: CheckCircle2, iconColor: "text-emerald-600" },
    { label: "Silent / Muted Streams", value: silentCount, icon: VolumeX, iconColor: "text-rose-600" },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
              Audio Loss Detector
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Format Codec Inspection
            </span>
          </div>
          <p className="text-xs text-[#636E72] mt-1">
            {account
              ? `Real-time stream audio health audit for ${account.channel_title || account.username} (${account.username})`
              : "Live audio track presence and silence detection for YouTube channel uploads"}
          </p>
        </div>

        <button
          onClick={handleRescan}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50 shrink-0 shadow-sm"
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

      {/* Local File Audio Upload Tester */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#17212B] flex items-center gap-2">
            <Upload size={18} className="text-[#2A9D8F]" />
            Direct Video/Audio File Silence &amp; Loss Diagnostic
          </h2>
          <p className="text-xs text-[#636E72] mt-0.5">
            Test any local audio file (.wav) against our PCM silence and frequency spectrum analyzer
          </p>
        </div>

        <form onSubmit={handleAnalyzeUpload} className="flex flex-col sm:flex-row items-center gap-3">
          <input
            type="file"
            ref={fileInputRef}
            accept="audio/*,video/mp4"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F7F8F5] border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <FileAudio size={15} />
            {selectedFile ? selectedFile.name : "Select Audio / WAV File"}
          </button>

          <button
            type="submit"
            disabled={!selectedFile || uploading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#17212B] hover:bg-[#2A9D8F] transition-colors disabled:opacity-50 shrink-0"
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Volume2 size={14} />}
            Analyze Audio Health
          </button>
        </form>

        {uploadError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0 text-red-600" />
            <span>{uploadError}</span>
          </div>
        )}

        {uploadResult && (
          <div className="p-4 rounded-2xl bg-[#F7F8F5] border border-gray-200/80 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    uploadResult.status === "intact"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}
                >
                  Status: {uploadResult.status}
                </span>
                <span className="text-xs font-bold text-gray-800">
                  Similarity: {(uploadResult.similarity * 100).toFixed(1)}%
                </span>
              </div>
              {uploadResult.details && (
                <p className="text-[11px] text-gray-600 mt-1">
                  Duration: {uploadResult.details.duration_s || "—"}s • Silence Ratio:{" "}
                  {uploadResult.details.silent_ratio != null ? `${(uploadResult.details.silent_ratio * 100).toFixed(1)}%` : "0%"}
                </p>
              )}
            </div>
            <span className="text-xs font-semibold text-emerald-600">Audit Complete</span>
          </div>
        )}
      </div>

      {/* Synced YouTube Videos List with Per-Video Audio Status */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#17212B]">
              Synced YouTube Videos — Audio Stream &amp; Acoustic Status
            </h2>
            <p className="text-xs text-[#636E72] mt-0.5">
              Real FFmpeg + PCM RMS energy audit (`silence_ratio &gt;= 85%` or `rms_db &lt; -45 dBFS` flags Audio Loss) alongside yt-dlp codec checks
            </p>
          </div>
          {audioIssues.length > 0 && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
              {audioIssues.length} Alert{audioIssues.length === 1 ? "" : "s"} Logged
            </span>
          )}
        </div>

        {auditError && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-red-600" />
            <span>{auditError}</span>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-[#636E72] py-10 text-center">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-red-600" />
            Loading synced video audio streams...
          </p>
        ) : videos.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Volume2 size={32} className="mx-auto text-gray-300" />
            <p className="font-bold text-sm text-[#17212B]">No YouTube videos synced yet</p>
            <p className="text-xs text-gray-400">
              Connect a YouTube channel in Settings to inspect live audio streams.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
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
                  className={`flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border ${
                    highlighted
                      ? "border-rose-400 ring-2 ring-rose-500/20"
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
                      {isAudioIntact ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Volume2 size={11} /> Audio Intact
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200">
                          <VolumeX size={11} /> {vid.audio_status || "Audio Loss / Silent Track"}
                        </span>
                      )}
                      {vid.audio_deep_audited && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                          <Radio size={10} /> Deep RMS Audited
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-[#17212B] truncate mt-1">
                      {vid.title}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                      <span className="text-[#636E72]">
                        RMS Level:{" "}
                        <strong className={`font-mono ${vid.rms_db != null && vid.rms_db < -45 ? "text-rose-600" : "text-[#17212B]"}`}>
                          {vid.rms_db != null ? `${vid.rms_db.toFixed(1)} dBFS` : "Pending Deep Audit"}
                        </strong>
                      </span>
                      <span className="text-[#636E72]">
                        Silence Ratio:{" "}
                        <strong className={`font-mono ${vid.silence_ratio != null && vid.silence_ratio >= 0.85 ? "text-rose-600" : "text-[#17212B]"}`}>
                          {vid.silence_ratio != null ? `${(vid.silence_ratio * 100).toFixed(1)}%` : "—"}
                        </strong>
                      </span>
                    </div>

                    {!isAudioIntact && (
                      <div className="mt-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                        <p className="font-semibold">
                          {vid.rms_db != null
                            ? `Silent Track Detected (${vid.rms_db.toFixed(1)} dBFS, ${((vid.silence_ratio || 0) * 100).toFixed(1)}% silence)`
                            : "Audio Codec Missing (acodec=none)"}
                        </p>
                        <p className="text-[11px] text-red-700 mt-0.5">
                          Viewers will hear silence or negligible audio. Re-encode video with an active audible AAC or Opus stream.
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-2.5">
                      <button
                        type="button"
                        onClick={() => handleDeepAudit(vid.id)}
                        disabled={isAuditing || scanning}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors disabled:opacity-50"
                      >
                        {isAuditing ? <Loader2 size={12} className="animate-spin" /> : <Radio size={12} />}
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

export default function AudioLossPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-xs text-[#636E72]">
          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-red-600" />
          Loading Audio Loss Detector...
        </div>
      }
    >
      <AudioLossContent />
    </Suspense>
  );
}
