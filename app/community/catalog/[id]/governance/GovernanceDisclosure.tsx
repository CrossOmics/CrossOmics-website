"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./governance.module.css";

export default function GovernanceDisclosure({ id, title, meta, defaultOpen = false, children }: {
  id?: string; title: string; meta?: ReactNode; defaultOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function openSection() {
      setOpen(true);
      ref.current?.scrollIntoView?.({ block: "start" });
    }
    function revealTarget() {
      if (!id || window.location.hash !== `#${id}`) return;
      openSection();
    }
    function followLink(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a");
      if (id && link?.getAttribute("href") === `#${id}`) openSection();
    }
    revealTarget();
    window.addEventListener("hashchange", revealTarget);
    document.addEventListener("click", followLink);
    return () => {
      window.removeEventListener("hashchange", revealTarget);
      document.removeEventListener("click", followLink);
    };
  }, [id]);
  return <div id={id} className={styles.disclosureSection}><details ref={ref} className={styles.disclosure} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><span>{title}</span>{meta && <span className={styles.disclosureMeta}>{meta}</span>}</summary>
    <div className={styles.disclosureBody}>{children}</div>
  </details></div>;
}
