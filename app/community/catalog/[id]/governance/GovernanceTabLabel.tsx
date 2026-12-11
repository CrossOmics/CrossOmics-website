"use client";
import type { ReactNode } from "react";
import { useLinkStatus } from "next/link";
import styles from "./governance.module.css";

/** Marks the tab being opened, so a slow server render does not look like a missed click. */
export default function GovernanceTabLabel({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? styles.tabPending : undefined} data-pending={pending ? "true" : undefined}>
    {children}{pending && <span className={styles.srOnly}> (loading)</span>}
  </span>;
}
