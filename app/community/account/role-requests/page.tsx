import type { Metadata } from "next";
import Link from "next/link";
import {requireAccount} from "@/lib/community/account";
import {roleRequests} from "@/lib/community/service";
import {roleName,roleRequestStatus} from "@/lib/community/role-requests";
import {AccountUnavailable} from "../AccountFrame";
import styles from "./role-requests.module.css";

export const metadata: Metadata = { title: "Role requests", robots: { index: false } };
const path="/community/account/role-requests";
export default async function RoleRequests({searchParams}:{searchParams:Promise<{scope?:string;page?:string}>}){
 const query=await searchParams,scope=query.scope==="review"?"review":"mine",page=Number(query.page||1);
 const {session}=await requireAccount(path+(scope==="review"?"?scope=review":""));if(!session?.contributor)return <AccountUnavailable/>;
 const valid=Number.isInteger(page)&&page>=1&&page<=9999;
 const data=valid&&session.registryV2Enabled?await roleRequests(scope,page):null;
 const href=(page:number)=>path+"?"+new URLSearchParams({scope,page:String(page)});
 return <><header className="community-heading community-account-heading"><h1>Role requests</h1><p>Follow your applications and respond to requests you can review.</p><div className="community-actions"><Link className="community-primary" href={path+"/new"}>Request a role</Link></div></header>
  {!valid?<p className="community-notice">Choose a valid page.</p>:!data?<p className="community-notice" role="status">Role requests are temporarily unavailable. Please try again later.</p>:<>
   <nav className={styles.tabs} aria-label="Role request views"><Link href={path} aria-current={scope==="mine"?"page":undefined}>My requests</Link>{data.canReviewRequests&&<Link href={path+"?scope=review"} aria-current={scope==="review"?"page":undefined}>Review queue</Link>}</nav>
   {scope==="review"&&!data.canReviewRequests?<p className="community-notice">You do not have permission to review role requests.</p>:<>
    <p className={styles.count}>{data.total} {data.total===1?"request":"requests"}</p>
    {data.items.length?<ul className={styles.list}>{data.items.map(item=><li key={item.id}><div className={styles.rowHeading}><h2><Link href={`${path}/${item.id}`}>{roleName(item.role)}{item.toolName?`: ${item.toolName}`:""}</Link></h2><span className={styles.status}>{roleRequestStatus[item.status]}</span></div>
     <p>{scope==="review"?`${item.applicantName} · `:""}Submitted <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString("en-US",{timeZone:"UTC"})}</time></p><p className={styles.preview}>{item.reason}</p>
     <Link className="community-link" href={`${path}/${item.id}`}>{scope==="review"?"Review request":"View request"}</Link></li>)}</ul>:<div className={styles.empty}><h2>{scope==="review"?"No requests need review":"No requests yet"}</h2><p>{scope==="review"?"Eligible applications will appear here and in Notifications.":"Submit a role request to contact the appropriate administrators or tool maintainers."}</p></div>}
    {(page>1||data.hasMore)&&<nav className={styles.actions} aria-label="Role request pages">{page>1&&<Link className="community-secondary" href={href(page-1)}>Previous</Link>}<span>Page {page}</span>{data.hasMore&&<Link className="community-secondary" href={href(page+1)}>Next</Link>}</nav>}
   </>}
  </>}
 </>;
}
