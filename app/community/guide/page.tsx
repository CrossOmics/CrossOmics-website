import type { Metadata } from "next";
import Link from "next/link";
import roleStyles from "./role-guide.module.css";

export const metadata: Metadata = { title: "User guide" };

const sections = [
  ["getting-started", "Getting started"], ["finding-tools", "Finding tools"], ["lineage", "Understanding lineage"],
  ["submitting", "Submitting a tool"], ["updates", "Submitting an update"], ["contributions", "Contribution tracking"],
  ["maintainers", "Maintainer guide"], ["governance", "Governance"]
] as const;
export default function UserGuide() {
  return <>
    <header className="community-heading"><h1>User Guide</h1><p>Find research software, understand its history and contribute work the community can build on.</p></header>
    <div className="community-guide-layout"><nav aria-label="Guide chapters">{sections.map(([id,title]) => <a key={id} href={`#${id}`}>{title}</a>)}</nav>
      <div className="community-guide-content">
        <section id="getting-started">
          <h2>Getting started</h2>
          <p>Browse <Link className="community-link" href="/#registry">Explore Existing Tools</Link> to find software and compare implementations. Use <Link className="community-link" href="/community/ranking">Tools Tracking</Link> to find tools that may need maintenance, or check <Link className="community-link" href="/community/requests">Development Requests</Link> for work people have proposed.</p>
          <p>To share your work, <Link className="community-link" href="/community/registry/submit">submit a tool</Link> or <Link className="community-link" href="/community/registry/submit?type=update">submit an update</Link> to an existing one. If you need software developed, maintained or optimized, <Link className="community-link" href="/community/requests/new">submit a development request</Link>.</p>
          <p>After signing in, open <Link className="community-link" href="/community/mine">My Contributions</Link> to see your work and access tools you maintain. Use <Link className="community-link" href="/community/registry/submissions">My Tool Submissions</Link> to check submission status.</p>
          <Link className="community-link" href="/community/overview">Learn about the community</Link>
        </section>
        <section id="finding-tools"><h2>Finding tools</h2><p>Search by tool name or research area to find the software you need. If a tool has multiple versions or implementations, compare them on its tool page.</p><p>Every contribution and edit has a corresponding record for public governance.</p><Link className="community-link" href="/#registry">Explore Existing Tools</Link></section>
        <section id="lineage"><h2>Understanding lineage</h2><p>Lineage allows you to explore recorded relationships across repositories. Each node represents an implementation, with its published version shown underneath. Connecting lines reflect recorded version ancestry. You can select a node to see its authors, citations and evidence, as well as observed repository updates.</p></section>
        <section id="submitting"><h2>Submitting a tool</h2><p>Choose Submit a Tool beside the registry, then sign in. Describe what the software does, provide the repository and version details, credit its original authors and add relevant metadata and a citation. Submit it for review and follow the result in My Tool Submissions.</p><p>Submitting a tool does not make you its original author or automatically give you maintenance access. Maintainer assignments refer to registered community accounts.</p><Link className="community-link" href="/community/registry/submit">Submit a Tool</Link></section>
        <section id="updates"><h2>Submitting an update</h2><p>Open the tool and choose Submit an Update. Select the published version you built on and describe your changes. You can submit a new repository or reference an upstream pull request. Provide the requested benchmark or pull-request evidence and credit the people who made the update.</p><p>Please note all updates will go through review from community administrator or maintainers of the tool before publication.</p></section>
        <section id="contributions"><h2>Contribution tracking</h2><p>Search for contributors by name or public username. Open a contributor’s public profile to see their name, username when available, the tools they maintain, and their published tool submissions and updates. Each profile also shows contribution counts and links to their work.</p><Link className="community-link" href="/community/contributors">Find contributors</Link></section>
        <section id="maintainers">
          <h2>Maintainer guide</h2>
          <p>Tool maintainers manage information for their assigned tools and recommend implementations as Maintainer Picks. Original authors receive separate credit. Submitting a tool or being credited as its author does not automatically grant maintainer access.</p>
          <p>Start with <Link className="community-link" href="/community/account/role-requests/new">Request a role</Link>, then follow your application in <Link className="community-link" href="/community/account/role-requests">My requests</Link>. Replies appear in <Link className="community-link" href="/community/account/notifications">Notifications</Link>.</p>
          <div className={roleStyles.guideLinks}>
            <Link href="/community/guide/tool-maintainer"><h3>Become a tool maintainer</h3><p>Follow the invitation and approval process to join a tool’s maintenance team.</p><span>View workflow</span></Link>
            <Link href="/community/guide/platform-administrator"><h3>Become a platform administrator</h3><p>See how the platform team verifies your account and grants administrator access.</p><span>View workflow</span></Link>
          </div>
        </section>
        <section id="governance"><h2>Governance</h2><p>All tool submissions and updates have hashes for traceability.</p><p>Blockchain-based technology is planned to support public governance.</p><Link className="community-link" href="/community/governance">Explore Public Governance</Link></section>
      </div>
    </div>
  </>;
}
