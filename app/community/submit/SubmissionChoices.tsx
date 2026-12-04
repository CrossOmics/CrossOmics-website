import Link from "next/link";

export default function SubmissionChoices({ catalogId }: { catalogId?: string }) {
  return <>
    <header className="community-heading"><h1>Contribute to the community</h1></header>
    <div className="community-submission-choices">
      <Link className="community-submission-choice" href="/community/registry/submit">
        <span className="community-choice-status">New tool</span><h2>Submit a Tool</h2>
        <p>Add a tool to the registry with its original author credits and usage details.</p>
        <span className="community-link">Submit for review</span>
      </Link>
      <Link className="community-submission-choice" href={`/community/registry/submit?${new URLSearchParams(catalogId ? { pipelineId: catalogId } : { type: "update" })}`}>
        <span className="community-choice-status">Existing tool</span><h2>Submit an Update</h2>
        <p>Share an improvement to an existing tool with evidence and a link to its source version.</p>
        <span className="community-link">Submit for review</span>
      </Link>
    </div>
    <p className="community-notice">All submissions follow the review process. <Link className="community-link" href="/community/guide#submitting">Read the contribution guide</Link>.</p>
  </>;
}
