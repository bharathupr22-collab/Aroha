"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  instagram,
  notifications,
  type IssueNotification,
  type MediaItem,
} from "@/services/api";
import {
  Volume2,
  VolumeX,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ExternalLink,
} from "lucide-react";

function AudioLossContent() {
  const searchParams = useSearchParams();
  const targetMediaId = searchParams.get("media_id");
  const targetIssueId = searchParams.get("issue_id");

  const [reels, setReels] = useState<MediaItem[]>([]);
  const [audioIssues, setAudioIssues] = useState<IssueNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, cat] = await Promise.all([
        instagram.getMedia(),
        notifications.getCatalog("audio_loss"),
      ]);
      setReels(
        ((mRes.data || []) as MediaItem[]).filter(
          (m) => m.media_type !== "BIO"
        )
      );
      setAudioIssues(cat || []);
    } catch {
      // ignore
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
      await instagram.sync();
      await loadData();
    } catch {
      // ignore
    } finally {
      setScanning(false);
    }
  };

  // A reel is silent if it has an audio-loss issue (any status — marking it
  // resolved does not restore the audio).
  const silentMediaIds = new Set(
    audioIssues.map((i) => i.media_id).filter((id): id is number => id !== null)
  );
  const issueByMediaId = new Map<number, IssueNotification>();
  for (const issue of audioIssues) {
    if (issue.media_id !== null && !issueByMediaId.has(issue.media_id)) {
      issueByMediaId.set(issue.media_id, issue);
    }
  }

  const totalReels = reels.length;
  const silentCount = reels.filter((r) => silentMediaIds.has(r.id)).length;
  const intactCount = totalReels - silentCount;

  const counters = [
    { label: "Total Reels Scanned", value: totalReels, icon: Volume2, iconColor: "text-[#2A9D8F]" },
    { label: "Audio Intact", value: intactCount, icon: CheckCircle2, iconColor: "text-emerald-600" },
    { label: "Silent / Muted Reels", value: silentCount, icon: VolumeX, iconColor: "text-red-600" },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
            Audio Loss Detector
          </h1>
          <p className="text-xs text-[#636E72] mt-1">
            Live audio check for @aroha_lmt — every synced Reel, verified
            against the backend scan.
          </p>
        </div>
        <button
          onClick={handleRescan}
          disabled={scanning || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#17212B] text-white hover:bg-[#2A9D8F] transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw size={14} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Re-scanning..." : "Re-scan Audio Streams"}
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

      {/* Reels list with per-reel audio status */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm">
        <h2 className="text-base font-bold text-[#17212B]">
          Synced Reels — Audio Status
        </h2>
        <p className="text-xs text-[#636E72] mt-0.5">
          Reels with no audio stream are flagged silent; the rest are intact
        </p>

        {loading ? (
          <p className="text-xs text-[#636E72] py-10 text-center">
            <Loader2 size={20} className="animate-spin mx-auto mb-2 text-[#2A9D8F]" />
            Loading synced Reels...
          </p>
        ) : reels.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Volume2 size={32} className="mx-auto text-gray-300" />
            <p className="font-bold text-sm text-[#17212B]">No Reels synced yet</p>
            <p className="text-xs text-gray-400">
              Press Re-scan Audio Streams to sync the profile and check audio.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {reels.map((reel) => {
              const isSilent = silentMediaIds.has(reel.id);
              const issue = issueByMediaId.get(reel.id);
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
                      {isSilent ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 text-red-700">
                          <VolumeX size={10} /> Silent / Muted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                          <Volume2 size={10} /> Audio Intact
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

                    {isSilent && issue && (
                      <div className="mt-2.5 p-3 rounded-xl bg-red-50/60 border border-red-100 space-y-1">
                        <p className="text-xs font-semibold text-red-900">
                          {issue.title}
                        </p>
                        <p className="text-xs text-red-800/80 leading-relaxed">
                          {issue.description}
                        </p>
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
    </div>
  );
}

export default function AudioLossPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-xs text-[#636E72]">
          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-[#2A9D8F]" />
          Loading Audio Loss Detector...
        </div>
      }
    >
      <AudioLossContent />
    </Suspense>
  );
}
