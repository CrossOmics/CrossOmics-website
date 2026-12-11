import type { Metadata } from "next";
import Link from "next/link";
import {requireAccount} from "@/lib/community/account";
import {registryV2Catalog,roleRequests} from "@/lib/community/service";
import {AccountUnavailable} from "../../AccountFrame";
import RequestForm from "../RequestForm";

export const metadata: Metadata = { title: "Request a role", robots: { index: false } };
export default async function NewRoleRequest({searchParams}:{searchParams:Promise<{role?:string;toolId?:string}>}){
 const query=await searchParams,role=query.role==="platform_admin"?"platform_admin":"tool_maintainer";
 const params=new URLSearchParams();if(query.role)params.set("role",role);if(query.toolId&&/^cp_[a-z0-9_]{1,61}$/.test(query.toolId))params.set("toolId",query.toolId);
 const path="/community/account/role-requests/new"+(params.size?"?"+params:"");
 const {session,name,provider}=await requireAccount(path);if(!session?.contributor)return <AccountUnavailable/>;
 const [requests,catalog]=await Promise.all([session.registryV2Enabled?roleRequests():null,registryV2Catalog()]);
 const tools=catalog.data?.items.filter(tool=>tool.versions.some(version=>!version.withdrawn)).map(tool=>({id:tool.id,name:tool.name}))??[];
 return <><header className="community-heading community-account-heading"><h1>Request a role</h1><p>Apply to maintain a tool or help administer the platform.</p></header>
  {!requests?<div className="community-notice" role="status"><p>Role requests are temporarily unavailable. Please try again later.</p><Link href="/community/account/role-requests">My requests</Link></div>:
   <RequestForm tools={tools} initialRole={role} initialToolId={query.toolId} github={provider==="github"} name={name} catalogUnavailable={!catalog.data}/>}
 </>;
}
