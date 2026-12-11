"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isNotificationInbox } from "@/lib/community/notifications";

export default function NotificationShortcut({ initialCount }: { initialCount: number | null }) {
  const [count, setCount] = useState(initialCount);
  const pathname = usePathname();
  useEffect(() => {
    setCount(initialCount);
    let active = true, pending = false;
    const controller = new AbortController();
    async function refresh() {
      if (document.visibilityState === "hidden" || pending) return;
      pending = true;
      try {
        const response = await fetch("/api/community/v2/me/notifications", {
          cache: "no-store", credentials: "same-origin", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])
        });
        const data: unknown = response.ok ? await response.json() : null;
        if (active) setCount(isNotificationInbox(data) ? data.total : null);
      } catch { if (active) setCount(null); }
      finally { pending = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false; controller.abort(); window.clearInterval(timer);
      window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh);
    };
  }, [initialCount, pathname]);
  const label = count === null ? "Notifications, count unavailable" :
    count === 0 ? "Notifications, no items need attention" : `Notifications, ${count} item${count === 1 ? " needs" : "s need"} attention`;
  return <Link href="/community/account/notifications" className="community-notification-shortcut" aria-label={label} aria-current={pathname === "/community/account/notifications" ? "page" : undefined}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
    <span className="community-notification-label">Notifications</span>
    {count !== null && count > 0 && <span className="community-notification-count" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
  </Link>;
}
