import type { LifecycleStep } from "@/lib/community/governance-lifecycle";
import styles from "./governance.module.css";

const stateText: Record<LifecycleStep["state"], string> = { done: "Completed", current: "In progress", upcoming: "Not started", stopped: "Stopped" };

function StepMarker({state}:{state:LifecycleStep["state"]}){
  if(state==="done")return <span className={`${styles.stepMarker} ${styles.stepDone}`}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg></span>;
  if(state==="stopped")return <span className={`${styles.stepMarker} ${styles.stepStopped}`}><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></span>;
  if(state==="current")return <span className={`${styles.stepMarker} ${styles.stepCurrent}`}><span/></span>;
  return <span className={`${styles.stepMarker} ${styles.stepUpcoming}`}/>;
}

/** Shared progress list for governance proposals. Presentation only: it never decides who may act. */
export default function GovernanceLifecycle({steps,label,compact=false}:{steps:LifecycleStep[];label:string;compact?:boolean}){
  return <ol className={`${styles.steps}${compact?` ${styles.stepsCompact}`:""}`} aria-label={label}>
    {steps.map(step=><li key={step.key} className={styles[`step_${step.state}`]}>
      <div className={styles.stepRail}><StepMarker state={step.state}/><span className={styles.stepLine} aria-hidden="true"/></div>
      <div className={styles.stepText}><strong>{step.title}<span className={styles.srOnly}> ({stateText[step.state]})</span></strong><span>{step.detail}</span></div>
    </li>)}
  </ol>;
}
