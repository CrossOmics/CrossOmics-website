"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const LineageContext = createContext<{ open: boolean; toggle: () => void } | null>(null);

function useLineage() {
  const context = useContext(LineageContext);
  if (!context) throw new Error("Tool lineage requires its disclosure provider.");
  return context;
}

export function ToolLineageProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const reveal = () => { if (window.location.hash === "#lineage") setOpen(true); };
    const onLink = (event: MouseEvent) => {
      const link = event.target instanceof window.Element ? event.target.closest("a[href]") : null;
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = new URL(link.getAttribute("href")!, window.location.href);
      if (target.pathname === window.location.pathname && target.search === window.location.search && target.hash === "#lineage") setOpen(true);
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    document.addEventListener("click", onLink);
    return () => { window.removeEventListener("hashchange", reveal); document.removeEventListener("click", onLink); };
  }, []);
  useEffect(() => {
    if (open && window.location.hash === "#lineage") document.getElementById("lineage")?.scrollIntoView?.({ block: "start" });
  }, [open]);
  return <LineageContext.Provider value={{ open, toggle: () => setOpen(value => !value) }}>{children}</LineageContext.Provider>;
}

export function ToolLineageToggle() {
  const { open, toggle } = useLineage();
  return <button type="button" className="community-secondary" aria-expanded={open} aria-controls="lineage" onClick={toggle}>
    {open ? "Hide lineage" : "View lineage"}
  </button>;
}

export function ToolLineagePanel({ children }: { children: ReactNode }) {
  const { open } = useLineage();
  return <section id="lineage" className="community-tool-lineage" aria-label="Tool lineage" hidden={!open}>
    {open && children}
  </section>;
}
