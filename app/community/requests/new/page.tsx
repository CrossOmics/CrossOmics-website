import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { communitySignInPath } from "@/lib/community/return-path";
import { communitySession } from "@/lib/community/service";
import { NewBountyForm } from "../BountyForms";

export const metadata: Metadata = { title: "Submit a development request", robots: { index: false } };

export default async function NewBountyPage() {
  const session = await communitySession();
  if (!session?.contributor) redirect(communitySignInPath("/community/requests/new"));
  return (
    <>
      <header className="community-heading">
        <h1>Submit a Development Request</h1>
        <p>Describe the research software task, expected outcome and relevant project information.</p>
      </header>
      <NewBountyForm />
    </>
  );
}
