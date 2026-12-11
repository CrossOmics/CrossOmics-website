import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./role-guide.module.css";

type Role = "tool-maintainer" | "platform-administrator";

export default function RoleGuide({ role, title, summary, children }: {
  role: Role; title: string; summary: string; children: ReactNode;
}) {
  return <div className={styles.page}>
    <header className={`community-heading ${styles.header}`}><h1>{title}</h1><p>{summary}</p></header>
    <div className={styles.layout}>
      <nav className={styles.navigation} aria-label="Role guides">
        <Link href="/community/guide#maintainers">User Guide</Link>
        <Link href="/community/account/role-requests/new">Request a role</Link>
        <Link href="/community/account/role-requests">My requests</Link>
        <Link href="/community/guide/tool-maintainer" aria-current={role === "tool-maintainer" ? "page" : undefined}>Tool maintainer</Link>
        <Link href="/community/guide/platform-administrator" aria-current={role === "platform-administrator" ? "page" : undefined}>Platform administrator</Link>
      </nav>
      <div className={styles.content}>{children}</div>
    </div>
  </div>;
}

export function Workflow({ id, children }: { id: string; children: ReactNode }) {
  return <figure className={styles.flow} aria-labelledby={id}>
    <figcaption id={id}>Access workflow</figcaption>
    {children}
  </figure>;
}

export function FlowStep({ actor, title, outcome = false, children }: {
  actor: string; title: string; outcome?: boolean; children: ReactNode;
}) {
  return <div className={`${styles.step}${outcome ? ` ${styles.outcome}` : ""}`}>
    <span className={styles.actor}>{actor}</span><h3>{title}</h3>
    <div className={styles.body}>{children}</div>
  </div>;
}

export function FlowArrow({ label }: { label?: string }) {
  return <div className={styles.connector}>
    <svg width="16" height="32" viewBox="0 0 16 32" fill="none" aria-hidden="true"><path d="M8 0v29m-4-4 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    {label && <span>{label}</span>}
  </div>;
}

export function InvitationRoutes({ children }: { children: ReactNode }) {
  return <div className={styles.branches} role="group" aria-label="Alternative invitation routes">{children}</div>;
}
