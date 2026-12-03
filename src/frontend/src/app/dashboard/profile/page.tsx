"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { users, ApiError } from "@/services/api";
import {
  User as UserIcon,
  Mail,
  Save,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
} from "lucide-react";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [loading, setLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      await users.updateProfile({ name });
      await refreshUser();
      setSuccess("Profile information updated successfully.");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to update profile.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = prompt(
      "Type 'DELETE' to confirm permanent deletion of your AROHA account, connected channels, and analytical records:"
    );

    if (confirmed !== "DELETE") {
      return;
    }

    setDeleteLoading(true);
    setError(null);

    try {
      await users.deleteAccount();
      window.location.href = "/";
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Failed to delete account. Please try again.");
      }
      setDeleteLoading(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          User Profile &amp; Security
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Manage your personal credentials and account data rights
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-3 rounded-lg bg-[var(--subtle-bg)] border border-[var(--border-subtle)] text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Profile Details Card */}
      <div className="p-5 rounded-xl bg-[var(--card-bg)] border border-[var(--border-subtle)] space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[var(--subtle-bg)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center text-lg font-semibold">
            {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{user?.name || "User"}</h2>
            <p className="text-xs text-[var(--text-muted)]">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1.5">
              Display Name
            </label>
            <div className="relative">
              <UserIcon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full pl-9 pr-4 py-2 bg-[var(--subtle-bg)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-neutral-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1.5">
              Email Address (Immutable)
            </label>
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full pl-9 pr-4 py-2 bg-[var(--subtle-bg)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-muted)] cursor-not-allowed opacity-75"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--text-primary)] text-[var(--content-bg)] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Save Changes
            </button>
          </div>
        </form>
      </div>

      {/* Danger Zone */}
      <div className="p-5 rounded-xl bg-red-50/50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 space-y-3">
        <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-semibold text-sm">
          <ShieldAlert size={16} />
          <span>Danger Zone: Permanent Account Deletion</span>
        </div>
        <p className="text-xs text-red-700/90 dark:text-red-300/80 leading-relaxed">
          Deleting your account permanently removes your profile, connected channels, media references, and inspection records.
        </p>

        <button
          type="button"
          onClick={handleDeleteAccount}
          disabled={deleteLoading}
          className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-red-600 hover:bg-red-700 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          {deleteLoading ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
          Permanently Delete Account
        </button>
      </div>
    </div>
  );
}
