import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import "./community/community.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <div className="page">
    <SiteHeader />
    <main className="community-main container community-not-found">
      <p className="community-not-found-code">404</p>
      <h1>Page not found</h1>
      <p>This page does not exist or has moved. Check the address, or continue from one of these pages.</p>
      <div className="community-actions">
        <Link className="community-primary" href="/community">Explore tools</Link>
        <Link className="community-secondary" href="/community/governance">Public governance</Link>
        <Link className="community-secondary" href="/community/guide">User guide</Link>
      </div>
    </main>
    <SiteFooter />
  </div>;
}
