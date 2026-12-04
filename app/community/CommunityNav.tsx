"use client";

import Link from "next/link";
import { NAV } from "@/lib/nav";
import { usePathname } from "next/navigation";


export default function CommunityNav() {
  const path = usePathname();
  return (
    <nav className="community-nav" aria-label="Community">
      <div className="community-nav-links">
        {NAV.map(({ href, label, external }) => {
          const active = path === href || (href === "/" ? path.startsWith("/community/catalog/") : href === "/community/submit" ? path.startsWith("/community/registry/") : path.startsWith(`${href}/`));
          if (external) return <a key={href} href={href}>{label} <span aria-hidden>↗</span></a>;
          return <Link key={href} href={href} aria-current={active ? "page" : undefined}>{label}</Link>;
        })}
      </div>
    </nav>
  );
}
