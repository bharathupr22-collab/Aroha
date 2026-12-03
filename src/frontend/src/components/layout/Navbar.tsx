"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "@/hooks/useSidebar";
import { useAuth } from "@/hooks/useAuth";
import { notifications, youtube, type YouTubeAccount } from "@/services/api";
import {
  Menu,
  Bell,
  User,
  LogOut,
  Settings,
  ChevronDown,
} from "lucide-react";

export default function Navbar() {
  const { setMobileOpen } = useSidebar();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [ytAccount, setYtAccount] = useState<YouTubeAccount | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const refreshHeader = () => {
      notifications.getSummary()
        .then((s) => setUnreadCount(s.unread_count))
        .catch(() => {});
      youtube.getAccount()
        .then((acc) => setYtAccount(acc))
        .catch(() => setYtAccount(null));
    };
    refreshHeader();
    window.addEventListener("aroha:notifications-updated", refreshHeader);
    return () => window.removeEventListener("aroha:notifications-updated", refreshHeader);
  }, [user, pathname]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    window.location.href = "/";
  };

  return (
    <header className="sticky top-0 z-30 h-13 bg-[var(--content-bg)] border-b border-[var(--border-subtle)]">
      <div className="flex items-center justify-between h-full px-4 sm:px-6 lg:px-8 gap-3">
        {/* Left: minimal mobile menu toggle + product identity */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] transition-colors duration-150"
            aria-label="Open menu"
          >
            <Menu size={18} strokeWidth={1.75} />
          </button>
          <span className="text-sm font-semibold tracking-wide text-[var(--text-primary)]">
            AROHA
          </span>
        </div>

        {/* Right: compact channel status, notifications bell, profile menu */}
        <div className="flex items-center gap-2">
          {user && (
            <Link
              href="/dashboard/settings"
              className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium border border-[var(--border-subtle)] bg-[var(--subtle-bg)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  ytAccount ? "bg-emerald-500" : "bg-neutral-400"
                }`}
              />
              <span className="truncate max-w-[160px]">
                {ytAccount ? ytAccount.username : "Connect Channel"}
              </span>
            </Link>
          )}

          {user && (
            <Link
              href="/dashboard#notifications"
              className="relative p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] transition-colors duration-150"
              aria-label="Notifications"
            >
              <Bell size={18} strokeWidth={1.75} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-red-600 text-white rounded-full text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
          )}

          {user ? (
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-[var(--hover-bg)] transition-colors duration-150"
                aria-label="User menu"
              >
                <div className="w-7 h-7 rounded-full border border-[var(--border-subtle)] bg-[var(--subtle-bg)] flex items-center justify-center text-[var(--text-primary)] text-xs font-semibold">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <ChevronDown
                  size={14}
                  className={`text-[var(--text-muted)] transition-transform duration-150 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 bg-[var(--card-bg)] rounded-xl border border-[var(--border-subtle)] shadow-sm py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-[var(--border-subtle)]">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    href="/dashboard/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors"
                  >
                    <User size={15} strokeWidth={1.75} /> Profile
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors"
                  >
                    <Settings size={15} strokeWidth={1.75} /> Settings
                  </Link>
                  <hr className="my-1 border-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2.5 w-full px-3.5 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-[var(--hover-bg)] transition-colors"
                  >
                    <LogOut size={15} strokeWidth={1.75} /> Log Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                Log In
              </Link>
              <Link
                href="/register"
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--text-primary)] text-[var(--content-bg)] transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
