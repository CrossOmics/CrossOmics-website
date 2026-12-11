import type { Metadata } from "next";
import Link from "next/link";
import RoleGuide, { FlowArrow, FlowStep, Workflow } from "../RoleGuide";
import styles from "../role-guide.module.css";

export const metadata: Metadata = { title: "Become a platform administrator | CrossOmics", description: "How the CrossOmics platform team verifies and grants administrator access." };

export default function PlatformAdministratorGuide() {
  return <RoleGuide role="platform-administrator" title="Become a platform administrator" summary="Administrator access requires a GitHub account and approval from the CrossOmics platform team.">
    <Workflow id="administrator-workflow">
      <FlowStep actor="You" title="Sign in with GitHub">
        <p>Sign in with the GitHub account you want authorized. Check the provider in <Link className="community-link" href="/community/account/security">Sign-in &amp; access</Link>.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="You" title="Submit an administrator request">
        <p>Explain why you want the role in <Link className="community-link" href="/community/account/role-requests/new?role=platform_admin">Request administrator access</Link>. Your GitHub account is included automatically.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="Platform administrators" title="Review and respond">
        <p>Administrators receive a <Link className="community-link" href="/community/account/notifications">Notifications</Link> alert and reply through the <Link className="community-link" href="/community/account/role-requests?scope=review">Review queue</Link>.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="You" title="Check the reply">
        <p>Check your status in <Link className="community-link" href="/community/account/role-requests">My requests</Link> and replies in <Link className="community-link" href="/community/account/notifications">Notifications</Link>. Follow any account verification instructions.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="Platform team" title="Grant access">
        <p>An authorized platform operator verifies your account and grants access.</p>
      </FlowStep>
      <FlowArrow />
      <FlowStep actor="You" title="Open Administration" outcome>
        <p>After access is granted, reload your account page and open <Link className="community-link" href="/community/admin">Administration</Link> from the account navigation to manage all tools.</p>
      </FlowStep>
    </Workflow>
    <p className={styles.note}>A request alone does not grant administrator access. Tool maintainer invitations apply only to their assigned tool.</p>
  </RoleGuide>;
}
