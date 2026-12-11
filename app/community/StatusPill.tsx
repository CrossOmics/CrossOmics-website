import type { StatusTone } from "@/lib/community/governance-lifecycle";

/** Small status label shared by governance pages and notifications. */
export default function StatusPill({ label, tone }: { label: string; tone: StatusTone }) {
  return <span className={`community-pill${tone === "stopped" ? "" : ` community-pill-${tone}`}`}>{label}</span>;
}
