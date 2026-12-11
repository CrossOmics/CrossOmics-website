import type { Metadata } from "next";
import Link from "next/link";
import { governanceEvent, registryV2Item, toolGovernance } from "@/lib/community/service";
import { governanceActionLabel, type GovernanceTarget } from "@/lib/community/governance";
import { actorNames, eventHeadline, eventProposals, formatGovernanceTime, proposalLifecycle, proposalTitle, shortId, type LifecycleStep } from "@/lib/community/governance-lifecycle";
import { httpsUrl } from "@/lib/community/https-url";
import EvidenceVerifier from "../../EvidenceVerifier";
import GovernanceLifecycle from "../../GovernanceLifecycle";
import styles from "../../governance.module.css";

export const metadata: Metadata = { title: "Governance event" };

const referenceLabels: Record<string, string> = { policy: "policy", authority: "authority", proposal: "proposal", vote: "approval", acceptance: "acceptance", supersedes: "supersedes" };

export default async function EventPage({params}:{params:Promise<{id:string;eventId:string}>}){
  const {id,eventId}=await params,path=`/community/catalog/${encodeURIComponent(id)}/governance`;
  const [detail,governance,tool]=await Promise.all([governanceEvent(eventId),toolGovernance(id),registryV2Item(id)]);
  if(!detail||detail.event.body.toolId!==id&&detail.event.body.toolId!=="global")return <section className="community-notice"><h1>Event unavailable</h1><p>This event does not exist for this tool, or the public log cannot be reached. The link has not been replaced with another event.</p></section>;
  const {event,dependencies,checkpoint}=detail,{body}=event,byId=new Map(dependencies.map(item=>[item.body.eventId,item]));
  const state=governance.data?.state??null,toolName=tool?.item?.name??id,label=governanceActionLabel(body.action);
  const global=body.toolId==="global",names=actorNames(state,[event,...dependencies]);
  const proposals=global?[]:eventProposals(body,state),single=proposals.length===1?proposals[0].proposal:null;
  const recordedStep:LifecycleStep[]=[{key:"recorded",title:`Recorded by ${body.actor.name}`,detail:formatGovernanceTime(body.recordedAt).label,state:"done"}];
  const headline=eventHeadline(body,proposals.map(item=>item.proposal),names,label),recorded=formatGovernanceTime(body.recordedAt);
  const fromRecord=proposals.some(item=>item.source==="recorded");
  const eventHref=(dependency:typeof event)=>`/community/catalog/${encodeURIComponent(dependency.body.toolId==="global"?id:dependency.body.toolId)}/governance/events/${dependency.body.eventId}`;
  const targets: GovernanceTarget[] = body.change.field === "recommendations" && Array.isArray(body.change.after) ? body.change.after : body.change.field === "adminPick" && body.change.after ? [body.change.after as GovernanceTarget] : [];
  return <div className={`${styles.explorer} ${styles.eventPage}`}>
    <nav aria-label="Breadcrumb" className={styles.breadcrumb}><Link href={`/community/catalog/${encodeURIComponent(id)}`}>{toolName}</Link><span aria-hidden="true">/</span><Link href={path}>Governance</Link><span aria-hidden="true">/</span><span aria-current="page">Event #{body.sequence}</span></nav>
    <div className={styles.eventLayout}>
      <article className={`${styles.eventCard} ${styles.eventMain}`}>
        <header className={styles.eventHeader}>
          {headline!==label&&<span className={styles.kicker}>{label}</span>}
          <h1>{headline}</h1>
          {body.reason&&<p>{body.reason}</p>}
        </header>
        {["tool.initialized","administrators.observed"].includes(body.action)&&<p className={styles.eventNote}>This is a service-observed baseline of existing permissions. It does not reconstruct historical grants or prove when those permissions were originally assigned.</p>}
        {global&&<p className={styles.eventNote}>This platform-wide record applies to every tool. It appears here because this tool’s history depends on it.</p>}
        {proposals.length===0&&<GovernanceLifecycle steps={recordedStep} label="Event record"/>}
        {single&&<GovernanceLifecycle steps={proposalLifecycle(single)} label="Proposal progress"/>}
        {proposals.length>1&&<div className={styles.lifecycleGroup}>{proposals.map(({proposal})=><section key={proposal.id} aria-label={proposalTitle(proposal,names)}><h2>{proposalTitle(proposal,names)}</h2><GovernanceLifecycle steps={proposalLifecycle(proposal)} label={`${proposalTitle(proposal,names)} progress`} compact/></section>)}</div>}
        {fromRecord&&<p className={styles.eventNote} role="note">Showing the status recorded on {recorded.date}. The current status could not be loaded, so later approvals, acceptance or expiry may not appear.</p>}
        {single?.acceptedEventId&&single.acceptedEventId!==body.eventId&&<p className={styles.meta}><Link className="community-link" href={`${path}/events/${single.acceptedEventId}`}>View acceptance record</Link></p>}
        {targets.length>0&&<section className={styles.eventSection} aria-labelledby="repository-context"><h2 id="repository-context">Repository context</h2><ul className={styles.basis}>{targets.map((target,index)=>{const url=httpsUrl(target.repository),commitUrl=url&&target.commit&&/^[0-9a-f]{40,64}$/i.test(target.commit)&&new URL(url).hostname==="github.com"?`${url.replace(/\/$/,"")}/commit/${target.commit}`:null;return <li key={index}>{url?<a className="community-link" href={url}>{target.repository}</a>:target.repository}{target.versionId?<p className={styles.meta}>Version {target.label||target.versionId} · {commitUrl?<a className="community-link" href={commitUrl}>Fixed commit {target.commit}</a>:<code>{target.commit||"Commit not recorded"}</code>}</p>:<p className={styles.meta}>Repository recommendation; future commits are not individually endorsed.</p>}<Link className="community-link" href={path+"?"+new URLSearchParams({repository:target.repository})}>Related governance records</Link></li>;})}</ul></section>}
        <section className={styles.eventSection} aria-labelledby="based-on">
          <h2 id="based-on">Based on</h2>
          {!body.references.length?<p className={styles.meta}>No governance references were recorded for this event.</p>:<ul className={styles.basis}>{body.references.map((reference,index)=>{const dependency=byId.get(reference.id);return <li key={`${reference.kind}-${reference.id}-${index}`}>{dependency?<Link href={eventHref(dependency)}>{governanceActionLabel(dependency.body.action)}</Link>:<span>Evidence incomplete: referenced event {reference.id} is unavailable.</span>} <span className={styles.meta}>· {referenceLabels[reference.kind]??reference.kind}{dependency?` · ${dependency.body.actor.name}`:""}</span></li>;})}</ul>}
        </section>
        <section className={styles.eventSection} aria-labelledby="technical">
          <h2 id="technical">Technical details</h2>
          <details className={styles.eventDisclosure} open={proposals.length===0&&body.change.field!=="initialState"}><summary>Recorded change · {body.change.field}</summary><div className={styles.details}><div><h3>Before</h3><pre className={styles.json}>{JSON.stringify(body.change.before,null,2)}</pre></div><div><h3>After</h3><pre className={styles.json}>{JSON.stringify(body.change.after,null,2)}</pre></div></div></details>
          {dependencies.some(dependency=>dependency.body.references.length>0)&&<details className={styles.eventDisclosure}><summary>Additional dependency records</summary><ul className={styles.basis}>{dependencies.map(dependency=><li key={dependency.body.eventId}><Link href={eventHref(dependency)}>{governanceActionLabel(dependency.body.action)} by {dependency.body.actor.name}</Link> <span className={styles.meta}>· {dependency.body.references.length} references</span></li>)}</ul></details>}
          <details className={styles.eventDisclosure}><summary>Full signed event</summary><pre className={styles.json}>{JSON.stringify(event,null,2)}</pre></details>
        </section>
      </article>
      <aside className={styles.eventAside} aria-label="Event summary">
        <dl className={`${styles.eventCard} ${styles.facts}`}>
          {global?<div><dt>Scope</dt><dd>Platform-wide</dd></div>:<div><dt>Tool</dt><dd><Link href={`/community/catalog/${encodeURIComponent(id)}`}>{toolName}</Link></dd></div>}
          {single?.candidate&&<div><dt>Candidate</dt><dd>{single.candidate.name}</dd></div>}
          <div><dt>Recorded by</dt><dd>{body.actor.name}</dd></div>
          <div><dt>Recorded</dt><dd><time dateTime={body.recordedAt}>{recorded.date}</time><span className={styles.meta}>{recorded.time}</span></dd></div>
          <div><dt>Event</dt><dd>#{body.sequence} · policy {body.policyVersion}</dd></div>
          <div><dt>Event ID</dt><dd><code title={body.eventId}>{shortId(body.eventId)}</code></dd></div>
        </dl>
        <div className={`${styles.eventCard} ${styles.signed}`}>
          <strong className={styles.signedTitle}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 1.5l5.5 2v4.2c0 3.2-2.3 5.7-5.5 6.8-3.2-1.1-5.5-3.6-5.5-6.8V3.5z"/><path d="M5.5 8l1.8 1.8L10.8 6"/></svg>Service-signed</strong>
          <p>Included in checkpoint {checkpoint.body.treeSize} of the public log.</p>
          <a className="community-link" href="#verify">Verify in browser</a>
          <a className="community-link" href={`/api/community/v2/governance/events/${body.eventId}/proof`} download={`governance-${body.eventId}.json`}>Download evidence package</a>
          <a className="community-link" href={`/api/community/v2/governance/events/${body.eventId}`} download={`event-${body.eventId}.json`}>Download event and dependencies</a>
          <p className={styles.meta}>Root hash <code title={checkpoint.body.rootHash}>{shortId(checkpoint.body.rootHash)}</code>. Service signatures attest the backend record. No independent witnesses or blockchain anchor have confirmed it.</p>
        </div>
      </aside>
    </div>
    <div id="verify" className={`${styles.eventCard} ${styles.eventVerify}`}><EvidenceVerifier eventId={body.eventId}/></div>
  </div>;
}
