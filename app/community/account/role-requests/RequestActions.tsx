"use client";
import {useRef,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {communityRequest} from "../../client";
import styles from "./role-requests.module.css";

export function ReviewRequest({id}:{id:string}){
 const [pending,setPending]=useState(false),[error,setError]=useState("");const router=useRouter();
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending)return;const form=new FormData(event.currentTarget);
  setPending(true);setError("");
  try{await communityRequest(`access-requests/${id}/review`,"POST",{decision:String(form.get("decision")),reason:String(form.get("reason")||"").trim()},"v2");router.refresh();}
  catch(error){setError(error instanceof Error?error.message:"The response could not be saved.");}
  finally{setPending(false);}
 }
 return <section className={styles.panel}><h2>Respond to this request</h2>
  <p>Reviewing this application does not grant role access. Continue through the existing invitation or platform authorization workflow after review.</p>
  <form className={styles.form} onSubmit={submit}>
   <label>Decision<select name="decision" disabled={pending}><option value="reviewed">Proceed with role workflow</option><option value="declined">Decline request</option></select></label>
   <label>Reply to the applicant<textarea name="reason" required maxLength={2000} rows={4} disabled={pending} placeholder="Explain the next step or why the request is declined." /></label>
   {error&&<p className="community-error" role="alert">{error}</p>}
   <button className="community-primary" disabled={pending}>{pending?"Saving…":"Send response"}</button>
  </form>
 </section>;
}
export function ReadResponse({id}:{id:string}){
 const [pending,setPending]=useState(false),[error,setError]=useState("");const router=useRouter();const inFlight=useRef(false);
 async function read(){if(inFlight.current)return;inFlight.current=true;setPending(true);setError("");
  try{await communityRequest(`access-requests/${id}/read`,"POST",{},"v2");router.refresh();}
  catch(error){setError(error instanceof Error?error.message:"The response could not be marked as read.");}
  finally{inFlight.current=false;setPending(false);}
 }
 return <div className={styles.actions}><button className="community-secondary" onClick={read} disabled={pending}>{pending?"Saving…":"Mark response as read"}</button>{error&&<p role="alert" className="community-error">{error}</p>}</div>;
}
