import {useMemo,useState} from "react";
import {Link} from "@tanstack/react-router";
import {useStore} from "@/lib/store";
import {quizAttemptsStore,customQuizAttemptsStore} from "@/lib/data/stores";
import {reviewPlan} from "@/lib/core-review";

export function CoreReview(){
  const rows=useStore(quizAttemptsStore),typed=useStore(customQuizAttemptsStore);
  const plan=useMemo(()=>rows&&typed?reviewPlan(rows,typed):undefined,[rows,typed]);
  const [pick,setPick]=useState<{id:string;value:number}>();
  if(!rows||!typed)return <p>Loading quiz results…</p>;
  if(!plan)return <p>No open mistakes for this profile. <Link className="underline" to="/quiz">Start a quiz</Link></p>;
  const {node,advice,search}=plan;
  const check=node.check;
  const choice=pick?.id===node.last.id?pick.value:undefined;
  return <div className="mt-2 space-y-3 rounded-xl border p-3 [overflow-wrap:anywhere]">
    <p className="font-semibold">{node.subject} · {node.topic}</p>
    <p>Last score {node.latest.correct}/{node.latest.total} · {node.misses.length} {node.misses.length===1?"attempt":"attempts"} with mistakes or skips{node.last.reflection?" · "+node.last.reflection:""}</p>
    <p>{advice}</p>
    {check&&<div className="space-y-2 rounded-lg bg-muted p-3">
      <p>{check[1]}</p>
      <div className="flex flex-wrap gap-2">{[check[2],check[3]].map((option,i)=>
        <button type="button" key={i} className="rounded-lg border bg-card px-4 py-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          aria-pressed={choice===i} onClick={()=>setPick({id:node.last.id,value:i})}>{option}</button>)}</div>
      <p role="status">{choice===undefined?"This check leaves your score unchanged.":(choice===check[4]?"Correct. ":"Review this step. ")+check[5]}</p>
    </div>}
    <div className="flex flex-wrap gap-4">
      <Link className="underline" to="/quiz" search={search}>Practise this topic</Link>
      <Link className="underline" to="/progress" search={{view:"errorgraph",focus:node.last.id}}>See ErrorGraph</Link>
    </div>
  </div>;
}
