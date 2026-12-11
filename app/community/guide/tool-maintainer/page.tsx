import type { Metadata } from "next";
import Link from "next/link";
import RoleGuide, { FlowArrow, FlowStep, InvitationRoutes, Workflow } from "../RoleGuide";
import styles from "../role-guide.module.css";

export const metadata: Metadata = { title: "Become a tool maintainer | CrossOmics", description: "Follow the invitation, approval and acceptance process to maintain a published tool." };

export default function ToolMaintainerGuide() {
  return <RoleGuide role="tool-maintainer" title="Become a tool maintainer" summary="Join a published tool’s maintenance team through an approved invitation. Tool submissions and author credit do not grant access.">
    <Workflow id="maintainer-workflow">
      <FlowStep actor="You" title="Submit a maintainer request">
        <p>Choose a tool in <Link className="community-link" href="/community/account/role-requests/new?role=tool_maintainer">Request maintainer access</Link> and describe how you can help. Your account is included automatically.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="Administrators and maintainers" title="Review the request">
        <p>Reviewers receive a <Link className="community-link" href="/community/account/notifications">Notifications</Link> alert and reply through the <Link className="community-link" href="/community/account/role-requests?scope=review">Review queue</Link>.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="You" title="Check the reply">
        <p>Check <Link className="community-link" href="/community/account/role-requests">My requests</Link> for status and <Link className="community-link" href="/community/account/notifications">Notifications</Link> for replies. If asked to proceed, follow either route below.</p>
      </FlowStep>
      <FlowArrow label="One of two routes" />
      <InvitationRoutes>
        <FlowStep actor="Platform administrator" title="Send a maintainer invitation">
          <p>Choose Prepare maintainer invitation in the reviewed request. The Contributor ID and public name are filled in. Add a public reason and send, without a maintainer vote.</p>
        </FlowStep>
        <FlowStep actor="Head maintainer" title="Approve the new maintainer">
          <p>Choose Prepare membership proposal in the reviewed request to fill in applicant details automatically. Any maintainer can propose. Only the head approves, and their own proposal includes approval.</p>
        </FlowStep>
      </InvitationRoutes>
      <FlowArrow label="Ready for acceptance" />
      <FlowStep actor="You" title="Accept the invitation">
        <p>Sign in with the invited account. On the tool’s governance page, open Team and proposals, add a public reason and select Accept invitation within seven days of creation.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="You" title="Manage your tool" outcome>
        <p>In <Link className="community-link" href="/community/mine">My Contributions</Link>, open Maintained Tools and select Manage this tool to edit its information and set Maintainer Picks.</p>
      </FlowStep>
    </Workflow>
    <p className={styles.note}>Administrators choose a head from existing maintainers in Manage governance, using Designate head maintainer. Without a head, an administrator can invite directly. Handoffs and removals still require majority approval.</p>
    <p className={styles.note}>Public governance records invitations, approvals and acceptance. Ask for a new invitation or proposal if yours expires or is superseded.</p>
  </RoleGuide>;
}
