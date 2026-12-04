import Link from "next/link";
import { redirect } from "next/navigation";
import { communitySignInPath } from "@/lib/community/return-path";
import { communitySession } from "@/lib/community/service";
import { NewBountyForm } from "../BountyForms";

export default async function NewBountyPage() {
  const session = await communitySession();
  if (!session?.contributor) redirect(communitySignInPath("/community/requests/new"));
  return (
    <>
      <header className="community-heading">
        <Link href="/community/requests" className="community-link">← Development Requests</Link>
        <h1>Submit a Development Request</h1>
        <p>Describe the research software task, expected outcome and relevant project information.</p>
      </header>
      <NewBountyForm />
    </>
  );
}
