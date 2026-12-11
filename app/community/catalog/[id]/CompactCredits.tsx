"use client";

import { useId, useState } from "react";
import type { RegistryCredit } from "@/lib/community/registry-v2";
import RegistryCredits from "../../RegistryCredits";

export default function CompactCredits({ credits, label }: { credits: RegistryCredit[]; label: "authors" | "maintainers" }) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const visible = expanded ? credits : credits.slice(0, 2);
  return <div className="community-compact-credits">
    <ul id={listId} className="community-credit-names">
      {visible.map((credit, index) => <li key={index}><RegistryCredits credits={[credit]} /></li>)}
    </ul>
    {credits.length > 2 && <button type="button" className="community-credit-toggle" aria-expanded={expanded} aria-controls={listId}
      onClick={() => setExpanded(value => !value)}>{expanded ? "Show fewer" : `Show all ${credits.length} ${label}`}</button>}
  </div>;
}
