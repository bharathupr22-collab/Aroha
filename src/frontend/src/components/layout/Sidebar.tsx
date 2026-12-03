"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "@/hooks/useSidebar";
import { useAuth } from "@/hooks/useAuth";
import { notifications, instagram, type InstagramAccount } from "@/services/api";
import { useTheme } from "@/hooks/useTheme";
import {
  Home,
  BarChart3,
  Link2,
  AudioWaveform,
  Scan,
  Newspaper,
  Settings,
  Sun,
  Moon,
  Monitor,
  User,
  PanelLeft,
  PanelLeftClose,
  X,
  LogIn,
} from "lucide-react";
import { InstagramIcon } from "@/components/icons/InstagramIcon";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  requiresAuth?: boolean;
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: Home, requiresAuth: true },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3, requiresAuth: true },
  { label: "Broken Links", href: "/dashboard/link-analyzer", icon: Link2, requiresAuth: true },
  { label: "Audio Loss", href: "/dashboard/audio-loss", icon: AudioWaveform, requiresAuth: true },
  { label: "Lip-Sync", href: "/dashboard/lip-sync", icon: Scan, requiresAuth: true },
  { label: "Trends & News", href: "/dashboard/trends", icon: Newspaper },
];

export default function Sidebar() {
  const { expanded, toggle, collapse, mobileOpen, setMobileOpen } = useSidebar();
  const pathname = usePathname();
  const { user } = useAuth();
  const { theme, cycleTheme } = useTheme();

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const themeLabel =
    theme === "dark" ? "Theme: Dark" : theme === "light" ? "Theme: Light" : "Theme: System";

  const renderTooltip = (text: string, show: boolean) =>
    show ? (
      <span
        role="tooltip"
        className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 border border-neutral-800 dark:border-neutral-200 opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-[60]"
      >
        {text}
      </span>
    ) : null;

  const renderRailContent = (isMobileDrawer: boolean) => {
    const showLabels = isMobileDrawer || expanded;
    const showTooltip = !isMobileDrawer && !expanded;

    return (
      <div className="flex flex-col h-full bg-[var(--sidebar-bg)] text-[var(--text-primary)] border-r border-[var(--border-subtle)] select-none">
        {/* Top-left toggle row */}
        <div
          className={`flex items-center h-13 shrink-0 border-b border-[var(--border-subtle)] ${
            showLabels ? "justify-between px-3" : "justify-center px-1.5"
          }`}
        >
          {showLabels && (
            <Link
              href="/dashboard"
              onClick={collapse}
              className="flex items-center gap-2.5 min-w-0 px-1"
            >
              <span className="w-6 h-6 rounded-md border border-[var(--border-subtle)] bg-[var(--card-bg)] flex items-center justify-center text-xs font-bold tracking-tight shrink-0">
                A
              </span>
              <span className="text-sm font-semibold tracking-wide truncate">
                AROHA
              </span>
            </Link>
          )}

          {!isMobileDrawer ? (
            <button
              type="button"
              onClick={toggle}
              className="group relative flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] transition-colors duration-150"
              aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}
            >
              {expanded ? <PanelLeftClose size={18} strokeWidth={1.75} /> : <PanelLeft size={18} strokeWidth={1.75} />}
              {renderTooltip("Open sidebar", showTooltip)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] transition-colors duration-150"
              aria-label="Close navigation drawer"
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Main Navigation Items (exact order) */}
        <nav className="flex-1 py-2.5 px-1.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const targetHref = item.requiresAuth && !user ? "/login" : item.href;

            return (
              <Link
                key={item.href}
                href={targetHref}
                onClick={collapse}
                aria-label={item.label}
                className={`group relative flex items-center h-9 rounded-lg transition-colors duration-150 ${
                  showLabels ? "gap-3 px-2.5 justify-start" : "justify-center px-0"
                } ${
                  active
                    ? "bg-[var(--active-bg)] text-[var(--text-primary)] font-medium"
                    : "text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon size={18} strokeWidth={1.75} className="shrink-0" />
                {showLabels && (
                  <span className="text-sm truncate">{item.label}</span>
                )}
                {renderTooltip(item.label, showTooltip)}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Section: Settings -> Theme Switch -> User Profile */}
        <div className="py-2.5 px-1.5 space-y-1 border-t border-[var(--border-subtle)] shrink-0">
          <Link
            href={user ? "/dashboard/settings" : "/login"}
            onClick={collapse}
            aria-label="Settings"
            className={`group relative flex items-center h-9 rounded-lg transition-colors duration-150 ${
              showLabels ? "gap-3 px-2.5 justify-start" : "justify-center px-0"
            } ${
              isActive("/dashboard/settings")
                ? "bg-[var(--active-bg)] text-[var(--text-primary)] font-medium"
                : "text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
            }`}
          >
            <InstagramIcon size={20} className="shrink-0" />
            <Settings size={18} strokeWidth={1.75} className="shrink-0" />
            {showLabels && <span className="text-sm truncate">Settings</span>}
            {renderTooltip("Settings", showTooltip)}
          </Link>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={themeLabel}
            className={`group relative w-full flex items-center h-9 rounded-lg transition-colors duration-150 text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] ${
              showLabels ? "gap-3 px-2.5 justify-start" : "justify-center px-0"
            }`}
          >
            <ThemeIcon size={18} strokeWidth={1.75} className="shrink-0" />
            {showLabels && <span className="text-sm truncate">{themeLabel}</span>}
            {renderTooltip(`${themeLabel} (click to switch)`, showTooltip)}
          </button>

          {user ? (
            <Link
              href="/dashboard/profile"
              onClick={collapse}
              aria-label="Profile"
              className={`group relative flex items-center h-9 rounded-lg transition-colors duration-150 ${
                showLabels ? "gap-3 px-2.5 justify-start" : "justify-center px-0"
              } ${
                isActive("/dashboard/profile")
                  ? "bg-[var(--active-bg)] text-[var(--text-primary)] font-medium"
                  : "text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
              }`}
            >
              <User size={18} strokeWidth={1.75} className="shrink-0" />
              {showLabels && (
                <span className="text-sm truncate">{user.name || "Profile"}</span>
              )}
              {renderTooltip(user.name ? `Profile (${user.name})` : "Profile", showTooltip)}
            </Link>
          ) : (
            <Link
              href="/login"
              onClick={collapse}
              aria-label="Sign In"
              className={`group relative flex items-center h-9 rounded-lg transition-colors duration-150 text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] ${
                showLabels ? "gap-3 px-2.5 justify-start" : "justify-center px-0"
              }`}
            >
              <LogIn size={18} strokeWidth={1.75} className="shrink-0" />
              {showLabels && <span className="text-sm truncate">Sign In</span>}
              {renderTooltip("Sign In", showTooltip)}
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Outside-click backdrop when desktop overlay sidebar is expanded */}
      {expanded && (
        <div
          className="fixed inset-0 z-40 hidden lg:block bg-black/20 dark:bg-black/40"
          onClick={() => collapse()}
          aria-hidden="true"
        />
      )}

      {/* Desktop persistent icon rail / overlay expanded sidebar */}
      <aside
        aria-label="Main navigation"
        className={`hidden lg:flex flex-col fixed top-0 left-0 h-screen z-50 transition-[width] duration-150 ease-out ${
          expanded ? "w-[240px]" : "w-[54px]"
        }`}
      >
        {renderRailContent(false)}
      </aside>

      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/40"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile off-canvas overlay drawer */}
      <aside
        aria-label="Mobile navigation"
        className={`fixed top-0 left-0 h-screen w-[240px] z-50 lg:hidden transition-transform duration-150 ease-out ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {renderRailContent(true)}
      </aside>
    </>
  );
}
