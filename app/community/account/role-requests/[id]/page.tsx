import type { Metadata } from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {requireAccount} from "@/lib/community/account";
import {roleRequest} from "@/lib/community/service";
import {roleName,roleRequestStatus} from "@/lib/community/role-requests";
import {AccountUnavailable} from "../../AccountFrame";
import ContributorId from "../../../mine/ContributorId";
import {ReadResponse,ReviewRequest} from "../RequestActions";
import styles from "../role-requests.module.css";

export const metadata: Metadata = { title: "Role request", robots: { index: false } };
export default async function RequestDetail({params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))notFound();
 const {session}=await requireAccount(`/community/account/role-requests/${id}`);if(!session?.contributor)return <AccountUnavailable/>;
 const {data,missing}=await roleRequest(id);if(missing)notFound();if(!data)return <p className="community-notice">Role requests are temporarily unavailable. Please try again later.</p>;
 const item=data.request;
 const workflow=item.role==="tool_maintainer"?`/community/catalog/${item.toolId}/governance?tab=team${data.viewerIsApplicant ? "" : `&request=${item.id}#manage-governance`}`:"/community/guide/platform-administrator";
 return <><header className="community-heading community-account-heading"><h1>{roleName(item.role)} request</h1><p>{item.toolName||"CrossOmics platform"}</p><div className="community-actions"><span className={styles.status}>{data.hasRequestedRole?"Access active":roleRequestStatus[item.status]}</span><Link href="/community/account/role-requests">My requests</Link>{!data.viewerIsApplicant&&<Link href="/community/account/role-requests?scope=review">Review queue</Link>}</div></header>
  <section className={styles.panel}><h2>Application</h2><dl className={styles.facts}><div><dt>Applicant</dt><dd>{item.applicantName}</dd></div><div><dt>Submitted</dt><dd><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("en-US",{timeZone:"UTC",timeZoneName:"short"})}</time></dd></div></dl><p className={styles.reason}>{item.reason}</p>
   {!data.viewerIsApplicant&&<details className={styles.identifier}><summary>Applicant account identifier</summary><ContributorId id={item.contributorId}/></details>}
  </section>
  {item.response&&<section className={styles.panel}><h2>Response</h2><p className={styles.meta}>{item.reviewerName}{item.reviewedAt&&<> · <time dateTime={item.reviewedAt}>{new Date(item.reviewedAt).toLocaleString("en-US",{timeZone:"UTC",timeZoneName:"short"})}</time></>}</p><p className={styles.reason}>{item.response}</p>
   {data.viewerIsApplicant&&!item.responseReadAt&&<ReadResponse id={item.id}/>}
  </section>}
  {data.hasRequestedRole?<p className="community-notice">This account already has the requested role.</p>:data.canReview?<ReviewRequest id={item.id}/>:item.status==="pending"?<p className="community-notice">Your request is awaiting an authorized reviewer. A reply will appear in Notifications.</p>:null}
  {item.status==="reviewed"&&!data.hasRequestedRole&&<section className={styles.panel}><h2>Next step</h2><p>This response does not grant role access. {item.role==="tool_maintainer"?"A maintainer invitation or approved membership proposal still needs to be accepted by the applicant.":"An authorized platform operator must verify the account and grant administrator access."}</p><Link className="community-secondary" href={workflow}>{item.role==="tool_maintainer"?(data.viewerIsApplicant?"Open tool governance":session.canManageRegistry?"Prepare maintainer invitation":"Prepare membership proposal"):"View administrator workflow"}</Link></section>}
 </>;
}
