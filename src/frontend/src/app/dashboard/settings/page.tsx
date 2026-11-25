"use client";

import React, { useState, useEffect } from "react";
import {
  youtube,
  consent,
  type YouTubeAccount,
  type ConsentRecord,
  ApiError,
} from "@/services/api";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ExternalLink,
  Sparkles,
  Radio,
  Trash2,
} from "lucide-react";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";

export default function SettingsPage() {
  const [account, setAccount] = useState<YouTubeAccount | null>(null);
  const [consents, setConsents] = useState<Record<string, ConsentRecord>>({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Channel connect form input
  const [channelInput, setChannelInput] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      try {
        const acc = await youtube.getAccount();
        setAccount(acc);
      } catch {
        setAccount(null);
      }

      try {
        const c = await consent.getAll();
        setConsents(c || {});
      } catch {
        // empty
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleConnectYouTube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelInput.trim()) {
      setError("Please enter a public YouTube handle (e.g. @freecodecamp) or channel URL.");
      return;
    }
    setError(null);
    setSuccess(null);
    setActionLoading(true);

    try {
      const res = await youtube.connect({
        handle: channelInput.trim(),
        max_videos: 6,
      });
      await loadData();
      setChannelInput("");
      setSuccess(
        `Connected ${res.account.username} (${res.account.subscribers.toLocaleString()} subscribers)! Synced ${res.videos.length} videos.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to connect YouTube channel. Please check the handle or URL.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleSyncAccount = async () => {
    setActionLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await youtube.sync();
      await loadData();
      setSuccess(
        `Live scan complete for ${res.account.username}! Refreshed ${res.videos.length} videos and descriptions.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to sync YouTube channel.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("Disconnect this YouTube channel? Cached video scans and description links will be cleared.")) {
      return;
    }

    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await youtube.disconnect();
      setAccount(null);
      setSuccess("YouTube channel disconnected successfully.");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to disconnect YouTube channel.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleConsent = async (type: "media_retention" | "model_training", currentStatus: boolean) => {
    setError(null);
    setSuccess(null);
    try {
      const updated = await consent.update(type, !currentStatus);
      setConsents((prev) => ({
        ...prev,
        [type]: updated,
      }));
      setSuccess(`Updated ${type === "media_retention" ? "Media Retention" : "Model Research Opt-In"} preference.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to update consent preferences.");
      }
    }
  };

  const mediaRetentionGranted = consents["media_retention"]?.consent_status === "granted";
  const modelTrainingGranted = consents["model_training"]?.consent_status === "granted";

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-[#17212B] tracking-tight">
          Settings &amp; Channel Connection
        </h1>
        <p className="text-xs text-[#636E72] mt-1">
          Zero-token, zero-API-key YouTube Creator &amp; Media Auditor connection manager
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle size={16} className="shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Connected YouTube Channel Card */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center shadow-sm">
              <YouTubeIcon size={26} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#17212B]">YouTube Channel Connection</h2>
              <p className="text-xs text-[#636E72] mt-0.5">
                Zero-token public channel connection powered by yt-dlp metadata extraction
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Radio size={12} className="animate-pulse text-emerald-600" />
            Zero Token Mode Active
          </div>
        </div>

        {/* If account is connected */}
        {account ? (
          <div className="p-5 rounded-2xl bg-[#F7F8F5] border border-gray-200/80 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {account.avatar_url ? (
                <img
                  src={account.avatar_url}
                  alt={account.username}
                  className="w-14 h-14 rounded-full border border-gray-200 object-cover shadow-sm"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-lg">
                  {account.username.replace("@", "").charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-base text-[#17212B]">{account.channel_title || account.username}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    LIVE CONNECTED
                  </span>
                </div>
                <p className="text-xs text-[#636E72] mt-0.5 font-medium">
                  {account.username} • {account.subscribers.toLocaleString()} subscribers
                </p>
                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[#636E72]">
                  <span>ID: <code className="bg-gray-100 px-1 py-0.5 rounded text-gray-700">{account.platform_user_id}</code></span>
                  {account.external_url && (
                    <a
                      href={account.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#2A9D8F] hover:underline"
                    >
                      View on YouTube <ExternalLink size={10} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSyncAccount}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#2A9D8F] bg-white border border-[#2A9D8F]/30 hover:bg-teal-50 transition-colors disabled:opacity-50"
              >
                <RefreshCw size={13} className={actionLoading ? "animate-spin" : ""} />
                Re-Scan Channel
              </button>
              <button
                onClick={handleDisconnect}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 bg-white border border-red-200 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} />
                Disconnect
              </button>
            </div>
          </div>
        ) : null}

        {/* Connect Form */}
        <div className="space-y-4 pt-1">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-[#636E72] space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#17212B]">
              <Sparkles size={14} className="text-[#2A9D8F]" /> Zero API Key &amp; Zero OAuth Architecture:
            </div>
            <ul className="list-disc pl-5 space-y-1 text-[11px]">
              <li>No Google Cloud Project, OAuth tokens, or YouTube Data API keys required.</li>
              <li>Connect any public creator channel by typing its handle (e.g. <code>@freecodecamp</code>) or full URL.</li>
              <li>Automatically pulls real subscriber counts, scans latest videos, checks audio stream health, and audits description links.</li>
            </ul>
          </div>

          <form onSubmit={handleConnectYouTube} className="p-5 rounded-2xl bg-[#F7F8F5] border border-gray-200/80 space-y-4">
            <p className="text-xs font-bold text-[#17212B] uppercase tracking-wider">
              {account ? "Switch / Connect Another YouTube Channel" : "Connect Public YouTube Channel"}
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#17212B] mb-1">
                YouTube Handle or Channel URL
              </label>
              <div className="relative">
                <YouTubeIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="e.g. @freecodecamp or https://www.youtube.com/@freecodecamp"
                  value={channelInput}
                  onChange={(e) => setChannelInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs text-[#17212B] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={actionLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-all shadow-sm disabled:opacity-50"
              >
                {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <YouTubeIcon size={16} />}
                Connect &amp; Scan Channel
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Informed Consent & Data Retention System */}
      <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#2A9D8F]" />
            <h2 className="text-base font-bold text-[#17212B]">Data Retention &amp; Informed Consent Policy</h2>
          </div>
          <p className="text-xs text-[#636E72] mt-1">
            AROHA enforces ethical media compliance. We never persist or train on media without explicit consent.
          </p>
        </div>

        <div className="divide-y divide-gray-100">
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-sm font-bold text-[#17212B]">Historical Media Retention</p>
              <p className="text-xs text-[#636E72] mt-0.5 leading-relaxed">
                Allow AROHA to retain reference audio fingerprints and video checksums for longitudinal change tracking.
              </p>
            </div>
            <button
              onClick={() => handleToggleConsent("media_retention", mediaRetentionGranted)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                mediaRetentionGranted ? "bg-[#2A9D8F]" : "bg-gray-200"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  mediaRetentionGranted ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-sm font-bold text-[#17212B]">AI Model Research Opt-In</p>
              <p className="text-xs text-[#636E72] mt-0.5 leading-relaxed">
                Explicitly permit anonymized audio-visual lip synchronization feature vectors to be included in our evaluation dataset.
              </p>
            </div>
            <button
              onClick={() => handleToggleConsent("model_training", modelTrainingGranted)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                modelTrainingGranted ? "bg-[#2A9D8F]" : "bg-gray-200"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  modelTrainingGranted ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
