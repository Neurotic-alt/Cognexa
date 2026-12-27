import { connections } from "@/lib/study-upgrades";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { addDays } from "date-fns";
import { Network } from "lucide-react";
import { errorGraph } from "@/lib/error-graph";
import { useStore } from "@/lib/store";
import { tasksStore, quizAttemptsStore, customQuizAttemptsStore } from "@/lib/data/stores";
import { newId, toISODate } from "@/lib/planner";
import { SUBJECTS } from "@/lib/data/subjects";
import { PageHeader, LoadingBlock } from "./common";

const pill = "inline-flex items-center justify-center rounded-xl border px-4 py-2 text-sm font-medium hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground";
const primary = "inline-flex items-center justify-center rounded-xl bg-primary text-primary-foreground px-4 py-3 font-medium";
type Node = ReturnType<typeof errorGraph>[number];

export function GraphSummary() {
  const rows = useStore(quizAttemptsStore), typed = useStore(customQuizAttemptsStore);
  if (!rows || !typed) return null;
  const nodes = errorGraph(rows, typed);
  const open = nodes.filter(n => !n.clean);
  if (!nodes.length) return null;
  return <Link to="/progress" search={{view:"errorgraph"}} className="surface-card flex items-center gap-3 p-4 mb-5">
    <Network className="shrink-0 text-primary"/><span className="min-w-0 break-words"><strong>ErrorGraph · {open.length} to revisit</strong>
    <span className="block text-sm text-muted-foreground">{open[0] ? "Next up · "+open[0].topic : "All latest attempts were correct"} · {nodes.length-open.length} clear</span></span>
    <span className="ml-auto">→</span></Link>;
}

export function ErrorGraph({focus}:{focus:string|undefined}) {
  const rows = useStore(quizAttemptsStore), typed = useStore(customQuizAttemptsStore);
  const [selected, select] = useState("");
  if (!rows || !typed) return <LoadingBlock/>;
  const nodes = errorGraph(rows, typed);
  const active = nodes.find(n=>n.key===selected) ?? nodes.find(n=>n.last.id===focus) ?? nodes[0];
  const open = nodes.filter(n=>!n.clean).length;
  return <>
    <PageHeader title="ErrorGraph" description="Trace a missed topic, check a foundation and plan your next attempt."/>
    <Link className="text-sm underline" to="/progress">Back to My Progress</Link>
    {!active ? <section className="surface-card mt-5 p-6"><h2 className="text-xl font-semibold">No missed topics yet</h2>
      <p className="my-4">Finish a quiz to map wrong and skipped answers here. Demo scores stay out of your graph.</p>
      <Link className={primary} to="/quiz">Start a quiz</Link></section> :
    <div className="mt-5 grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <section className="min-w-0"><h2 className="font-semibold">{open} to revisit · {nodes.length-open} clear</h2>
        <p className="my-2 text-sm text-muted-foreground">Repeated misses and higher error rates come first. Clear means a perfect latest attempt.</p>
        <div className="flex overflow-x-auto gap-2 pb-2 lg:flex-col lg:max-h-[36rem]">
          {nodes.map(n=><button key={n.key} aria-pressed={active.key===n.key} className={pill+" flex-col items-start text-left min-w-40 max-w-60 shrink-0 break-words"} onClick={()=>select(n.key)}>
            <span className="text-xs">{n.subject} · {n.clean?"Clear":n.misses.length===1?"1 missed attempt":n.misses.length+" missed attempts"}</span>
            <strong className="w-full">{n.topic}</strong>
          </button>)}
        </div>
      </section>
      <Detail key={active.last.id} node={active} nodes={nodes} select={select}/>
    </div>}
  </>;
}

const reasons = ["Concept gap","Calculation","Misread","Time pressure"] as const;
function Detail({node:n,nodes,select}:{node:Node;nodes:Node[];select:(key:string)=>void}) {
  const [answer, choose] = useState<number>();
  const [category, setCategory] = useState(n.subjectId ?? "");
  const tasks = useStore(tasksStore);
  const subjectId = SUBJECTS.find(s=>s.id===category)?.id;
  const date = toISODate(addDays(new Date(),1));
  const title = ("Review "+n.subject+" · "+n.topic).slice(0,120);
  const planned = (t:{date:string;title:string;subjectId:string})=>t.date===date && t.title===title && t.subjectId===subjectId;
  const reason = n.last.reflection;
  function tag(value:typeof reasons[number]) {
    const reflection = value===reason ? undefined : value;
    if (n.subjectId) quizAttemptsStore.set(all=>all.map(r=>r.id===n.last.id?{...r,reflection}:r));
    else customQuizAttemptsStore.set(all=>all.map(r=>r.id===n.last.id?{...r,reflection}:r));
  }
  const check = n.check;
  const subject = n.subjectId ? {subject:n.subjectId} : {customSubject:n.subject};
  const topicId = "topicId" in n.last ? n.last.topicId : "";
  const edge=connections[topicId];
  const linked=SUBJECTS.find(s=>s.topics.some(t=>t.id===edge?.[0]));
  const target=linked?.topics.find(t=>t.id===edge?.[0]);
  const existing=nodes.find(other=>"topicId" in other.last && other.last.topicId===target?.id);
  const preset = SUBJECTS.find(s=>s.id===n.subjectId)?.topics.some(t=>t.id===topicId);
  const prompt = "Help me review "+n.topic+". "+(reason?"I marked "+reason+". ":"")+(check?"Check my understanding of "+check[0]+". ":"")+"Ask one diagnostic question before explaining.";
  return <section className="surface-card min-w-0 break-words p-4 sm:p-6">
    <div className="mx-auto max-w-sm rounded-2xl bg-primary p-4 text-center text-primary-foreground">
      <p className="text-xs uppercase tracking-wider">{n.subject}</p><h2 className="text-xl font-semibold">{n.topic}</h2>
      <p className="text-sm">{n.previous && <>Previous {n.previous.correct}/{n.previous.total} → </>}Latest {n.latest.correct}/{n.latest.total}</p>
    </div>
    <svg aria-hidden="true" viewBox="0 0 100 12" preserveAspectRatio="none" className="h-8 w-full text-primary"><path d="M50 0V6H25V12 M50 6H75V12" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" fill="none"/></svg>
    <div className="grid grid-cols-2 gap-3 text-center">
      <div className="rounded-xl bg-muted p-3"><strong>{n.wrong}</strong> wrong</div>
      <div className="rounded-xl bg-muted p-3"><strong>{n.skipped}</strong> skipped</div>
    </div>
    <p className="mt-2 text-center text-sm text-muted-foreground">Last missed attempt · {n.last.takenAt.slice(0,10)}{n.unknown>0 && " · "+n.unknown+" unclassified"}</p>
    <div className="my-5 border-y py-4"><h3 className="font-semibold">What got in the way?</h3>
      <p className="text-sm text-muted-foreground">Tag that attempt. Counts include your earlier tags for this topic.</p>
      <div className="mt-3 flex flex-wrap gap-2">{reasons.map(r=><button className={pill} key={r} aria-pressed={reason===r} onClick={()=>tag(r)}>{r} · {n.misses.filter(m=>m.reflection===r).length}</button>)}</div>
    </div>
    {edge && linked && target && <div className="mb-5 border-l-2 border-primary pl-4">
      <h3 className="font-semibold">{n.topic} → {target.name}</h3>
      <p className="my-2 text-sm">{edge[1]}</p>
      <div className="flex flex-wrap gap-2">
        {existing && <button className={pill} onClick={()=>select(existing.key)}>View linked results · {existing.latest.correct}/{existing.latest.total}</button>}
        <Link className={pill} to="/quiz" search={{subject:linked.id,topic:target.id,count:5}}>Practise {target.name}</Link>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Suggested connection based on the topic. A missed answer alone can’t establish the cause.</p>
    </div>}
    {check && <div className="mb-5 rounded-xl border p-4">
      <h3 className="font-semibold">Foundation check · {check[0]}</h3>
      <p className="text-sm text-muted-foreground">A possible connection. This check won’t change your quiz score.</p>
      <p className="my-3">{check[1]}</p>
      <div className="flex flex-wrap gap-2">{[check[2],check[3]].map((a,i)=><button key={a} className={pill} aria-pressed={answer===i} onClick={()=>choose(i)}>{a}</button>)}</div>
      <p role="status" className="mt-2">{answer!==undefined && (answer===check[4]?"Correct. ":"Review this step. ")+check[5]}</p>
    </div>}
    <div className="flex flex-wrap gap-2">
      <Link className={primary} to="/quiz" search={{...subject,...(preset?{topic:topicId}:{customTopic:n.topic}),count:5}}>Practise this topic</Link>
      <Link className={pill} to="/companion" search={{...subject,prompt}}>Ask Companion</Link>
      {!n.subjectId && <select aria-label="Planner subject" className="rounded-xl border bg-background p-2" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Planner subject</option>{SUBJECTS.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select>}
      {tasks?.some(planned)?<Link className={pill} to="/planner">Scheduled · View planner</Link>:
        <button className={pill+" disabled:opacity-50"} disabled={!tasks||!subjectId} onClick={()=>{
          if (subjectId) tasksStore.set(all=>all.some(planned)?all:[...all,{id:newId("task"),title,date,subjectId,durationMin:15,done:false}]);
        }}>Plan 15 min tomorrow</button>}
    </div>
  </section>;
}
