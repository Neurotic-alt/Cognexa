import {useState} from "react";
import {submitAIReport} from "@/lib/data/stores";
import {useSyncStatus} from "@/lib/data/cloud-sync";

export function ReportAI({source,content}:{source:"Companion"|"Quiz";content:string}){
  const sync=useSyncStatus();
  const [reason,setReason]=useState("Unsafe or offensive");
  const [excerpt,setExcerpt]=useState(content.slice(0,600));
  const [state,setState]=useState<"ready"|"saving"|"sent"|"error">("ready");
  if(sync.state==="guest")return null;
  if(state==="sent")return <p role="status" className="my-2 text-sm">Report received. Thank you.</p>;
  return <details className="my-2 text-sm">
    <summary className="cursor-pointer text-muted-foreground underline">Report AI content</summary>
    <div className="my-2 grid min-w-0 gap-3 rounded-xl border p-3">
      <label>Reason<select className="block w-full rounded-lg border bg-background p-2" value={reason} onChange={e=>setReason(e.target.value)}>
        {["Unsafe or offensive","Incorrect answer","Personal information","Other"].map(r=><option key={r}>{r}</option>)}
      </select></label>
      <label>Excerpt for review
        <textarea className="block w-full rounded-lg border bg-background p-2" rows={3} maxLength={600} value={excerpt} onChange={e=>setExcerpt(e.target.value)}/>
      </label>
      <p>Remove personal details first. Only the edited excerpt, reason, feature, time and account ID go to Cognexa for review.</p>
      <button type="button" disabled={!excerpt.trim()||state==="saving"} className="rounded-lg bg-primary p-2 text-primary-foreground disabled:opacity-50" onClick={async()=>{
        setState("saving");
        try{await submitAIReport(source,reason,excerpt);setState("sent")}catch{setState("error")}
      }}>{state==="saving"?"Sending…":"Send report"}</button>
      {state==="error"&&<p role="alert">Report not confirmed. Check your sign-in and connection before retrying.</p>}
    </div>
  </details>;
}
