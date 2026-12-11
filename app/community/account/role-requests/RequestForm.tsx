"use client";
import {useRef,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {communityRequest} from "../../client";
import type {RequestedRole} from "@/lib/community/role-requests";
import styles from "./role-requests.module.css";

export default function RequestForm({tools,initialRole,initialToolId,github,name,catalogUnavailable=false}:{
 tools:{id:string;name:string}[];initialRole:RequestedRole;initialToolId?:string;github:boolean;name:string;catalogUnavailable?:boolean;
}){
 const [role,setRole]=useState(initialRole),[pending,setPending]=useState(false),[error,setError]=useState("");
 const attempt=useRef<{fingerprint:string;id:string}|null>(null),router=useRouter();
 const unavailable=role==="platform_admin"?!github:catalogUnavailable||tools.length===0;
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending||unavailable)return;
  const form=new FormData(event.currentTarget),reason=String(form.get("reason")||"").trim();
  if([...reason].length<20||[...reason].length>2000){setError("Use 20 to 2000 characters to explain your request.");return;}
  const input={role,...(role==="tool_maintainer"?{toolId:String(form.get("toolId")||"")}:{}),reason};
  const fingerprint=JSON.stringify(input);if(attempt.current?.fingerprint!==fingerprint)attempt.current={fingerprint,id:crypto.randomUUID()};
  setPending(true);setError("");
  try{const result=await communityRequest<{request:{id:string}}>("access-requests","POST",{...input,requestId:attempt.current!.id},"v2");router.push(`/community/account/role-requests/${result.request.id}`);router.refresh();}
  catch(error){setError(error instanceof Error?error.message:"The request could not be submitted.");}
  finally{setPending(false);}
 }
 return <form className={styles.form} onSubmit={submit}>
  <p className={styles.identity}>Submitting as {name}. Your account is attached automatically.</p>
  <label>Requested role<select name="role" value={role} onChange={event=>{setRole(event.target.value as RequestedRole);setError("");}} disabled={pending}>
   <option value="tool_maintainer">Tool maintainer</option><option value="platform_admin">Platform administrator</option>
  </select></label>
  {role==="tool_maintainer"&&<label>Tool<select name="toolId" required defaultValue={tools.some(tool=>tool.id===initialToolId)?initialToolId:""} disabled={pending||unavailable}>
   <option value="" disabled>Choose a published tool</option>{tools.map(tool=><option key={tool.id} value={tool.id}>{tool.name}</option>)}
  </select></label>}
  {role==="tool_maintainer"&&unavailable&&<p className="community-notice">{catalogUnavailable?"The tool list is temporarily unavailable. Try refreshing this page.":"No published tools are available for a maintainer request yet."}</p>}
  {role==="platform_admin"&&!github&&<p className="community-notice">Platform administrator requests currently require a GitHub account. Check <Link href="/community/account/security">Sign-in &amp; access</Link> to use the appropriate account.</p>}
  <label>Why are you requesting this role?<textarea name="reason" required minLength={20} maxLength={2000} rows={6} disabled={pending} placeholder="Describe your experience and how you would like to help." aria-describedby="role-request-privacy" /></label>
  <p id="role-request-privacy" className={styles.help}>{role==="tool_maintainer"?"Platform administrators and the selected tool’s current maintainers":"Platform administrators"} can review your request. Your application and replies stay private. Any later invitation or membership decision follows the existing role workflow.</p>
  {error&&<p className="community-error" role="alert">{error}</p>}
  <div className={styles.actions}><button className="community-primary" disabled={pending||unavailable}>{pending?"Submitting…":"Submit request"}</button><Link href="/community/account/role-requests">My requests</Link></div>
 </form>;
}
