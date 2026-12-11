import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { communitySignInPath } from "@/lib/community/return-path";
import Link from "next/link";
import { communitySession, registryV2Catalog } from "@/lib/community/service";
import RegistryForm from "./RegistryForm";
import RegistryFormV2 from "./RegistryFormV2";

export const metadata: Metadata = { title: "Submit a tool or update", robots: { index: false } };

const path = "/community/registry/submit";
const legacyResults: Record<string, string> = {
  processing: "Your previous Registry pull request attempt is still being processed.",
  expired: "Your previous GitHub authorization expired.",
  denied: "GitHub did not grant public repository access for your previous submission.",
  account: "Your previous authorization used a different GitHub account.",
  fork: "The Registry fork could not be used for your previous submission.",
  source: "The source repository or commit for your previous submission was unavailable.",
  rate: "Your previous submission reached GitHub's request limit.",
  conflict: "The Registry or submission branch changed during your previous submission.",
  unavailable: "The previous GitHub submission service was unavailable.",
  retry: "GitHub could not confirm your previous submission."
};

export default async function RegistrySubmitPage({ searchParams }: {
  searchParams: Promise<{ pr?: string; result?: string; pipelineId?: string; type?: string }>;
}) {
  const [session, query] = await Promise.all([communitySession(), searchParams]);
  const signedIn = Boolean(session?.contributor);
  const pipelineId = typeof query.pipelineId === "string" && /^cp_[a-z0-9_]{1,61}$/.test(query.pipelineId)
    ? query.pipelineId : undefined;
  const returnTo = !pipelineId && query.type === "update" ? path + "?type=update" : pipelineId ? path + "?" + new URLSearchParams({ pipelineId }) : path;
  if (session && !session.contributor) redirect(communitySignInPath(returnTo));
  const pr = typeof query.pr === "string" && /^[1-9]\d{0,15}$/.test(query.pr) ? query.pr : null;
  const legacyResult = signedIn && !pr && typeof query.result === "string" && Object.hasOwn(legacyResults, query.result)
    ? legacyResults[query.result] : null;
  const v2 = session?.registryV2Enabled === true;
  const available = v2 && session?.registryV2Available === true;
  const catalog = available && signedIn ? await registryV2Catalog() : null;
  const unavailableMessage = !available
    ? "Tool registration is temporarily unavailable. Please try again later."
    : catalog?.error || undefined;
  return (
    <>
      <header className="community-heading">
        <h1>Submit a Tool or Update</h1>
        <p>Register an original tool, or submit an update to an existing tool. CrossOmics administrators review submissions before publication.</p>
        {v2 && signedIn && <div className="community-actions">
          <Link className="community-link" href="/community/registry/submissions">My Tool Submissions</Link>
        </div>}
      </header>
      {legacyResult && <p className="community-notice" role="alert">{legacyResult}{" "}
        <a className="community-link" href="https://github.com/CrossOmics/pipeline-registry/pulls">Check Registry pull requests on GitHub</a> before starting a new submission.
      </p>}
      {pr && signedIn ? (
        <RegistryForm pr={pr} />
      ) : !session ? (
        <p className="community-notice">Website submissions are temporarily unavailable. Try again shortly.</p>
      ) : (
        <RegistryFormV2 items={catalog?.data?.items ?? []} submitter={session.contributor!} initialId={pipelineId} initialType={query.type === "update" ? "update" : "original"} unavailableMessage={unavailableMessage} updateAuthorsAvailable={session.registryUpdateAuthorsAvailable} />
      )}
    </>
  );
}
