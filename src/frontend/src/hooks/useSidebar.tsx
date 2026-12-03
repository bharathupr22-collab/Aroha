"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

interface SidebarContextType {
  expanded: boolean;
  toggle: () => void;
  setExpanded: (v: boolean) => void;
  collapse: () => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  // Always collapsed by default (ChatGPT-style icon-only rail)
  const [expanded, setExpandedState] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const setExpanded = useCallback((v: boolean) => {
    setExpandedState(v);
  }, []);

  const collapse = useCallback(() => {
    setExpandedState(false);
    setMobileOpen(false);
  }, []);

  const toggle = useCallback(() => {
    setExpandedState((prev) => !prev);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExpandedState(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <SidebarContext.Provider
      value={{ expanded, toggle, setExpanded, collapse, mobileOpen, setMobileOpen }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar must be used within SidebarProvider");
  return ctx;
}
