import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { settingsStore, tasksStore } from "@/lib/data/stores";
import { getSubject } from "@/lib/data/subjects";
import type { StudentSettings, QuizAttempt, StudyTask } from "@/lib/data/types";
import { chapters, revisionPlan } from "@/lib/revision-plan";
import { subjectsFor, target } from "@/lib/preparation";
import { daysUntil } from "@/lib/planner";

export function Revision({settings,today,tasks,attempts}:{settings:StudentSettings;today:Date;tasks:StudyTask[];attempts:QuizAttempt[]}) {
  const [expanded,setExpanded]=useState(false);
  const plan=settings.preparation!;
  const subjects=subjectsFor(target(plan));
  const list=chapters(settings);
  const extra=settings.extraChapters?.[plan.goal]??[];
  const done=settings.completedChapters?.[plan.goal]??[];
  const count=list.filter(t=>done.includes(t.id)).length;
  const proposed=revisionPlan(settings,today,tasks,attempts);
  return <section className="surface-card mb-5 min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)} className="text-left font-semibold">Chapter checklist · {count}/{list.length} {expanded?"−":"+"}</button>
      <Link className="text-sm underline" to="/companion">Weekly AI report in Companion</Link>
    </div>
    <progress className="block h-2 w-full accent-primary" value={count} max={list.length} aria-label="Chapter completion"/>
    {expanded && <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Check off finished topics or add chapters from your syllabus.</p>
      <form className="flex flex-wrap gap-2" onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const data=new FormData(form);
        const subject=subjects.find(t=>t.id===data.get("subject"));
        const name=String(data.get("chapter")??"").trim().replace(/\s+/g," ");
        if(!subject || !name) return;
        if(list.some(t=>t.subjectId===subject.id && t.name.toLowerCase()===name.toLowerCase())){
          toast.info("This chapter is already on your list.");return;
        }
        if(extra.length>=120){toast.info("This profile has reached 120 extra chapters.");return;}
        settingsStore.set(s=>({...s,extraChapters:{...s.extraChapters,[plan.goal]:[...extra,{name,subjectId:subject.id}]}}));
        form.reset();
      }}>
        <select name="subject" aria-label="Chapter subject" className="min-w-0 rounded-lg border bg-background p-2 text-sm">{subjects.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <input className="min-w-0 flex-1 basis-44 rounded-lg border bg-background px-3 py-2 text-sm" aria-label="Chapter name" name="chapter" required maxLength={64} placeholder="Chapter name"/>
        <Button type="submit" variant="outline">Add chapter</Button>
      </form>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map(t=><div key={t.id} className="flex items-center justify-between gap-2"><label className="flex min-w-0 items-center gap-2 break-all text-sm">
          <input type="checkbox" checked={done.includes(t.id)} onChange={e=>{
            const checked=e.target.checked;
            settingsStore.set(s=>{
              const current=s.completedChapters?.[plan.goal]??[];
              return {...s,completedChapters:{...s.completedChapters,[plan.goal]:checked?[...new Set([...current,t.id])]:current.filter(id=>id!==t.id)}};
            });
          }}/>{t.name} <span className="text-xs text-muted-foreground">{t.name.startsWith("Optional")?"ACT":getSubject(t.subjectId).name}</span>
        </label>
        {extra.some(c=>c.name===t.name && c.subjectId===t.subjectId) && <button type="button" className="text-xs underline" aria-label={"Remove "+t.name} onClick={()=>{
          settingsStore.set(s=>({...s,extraChapters:{...s.extraChapters,[plan.goal]:extra.filter(c=>c.name!==t.name||c.subjectId!==t.subjectId)},
            completedChapters:{...s.completedChapters,[plan.goal]:done.filter(id=>id!==t.id)}}));
        }}>Remove</button>}
        </div>)}
      </div>
    </div>}
    {!plan.examDate || daysUntil(plan.examDate,today)<=0 ?
      <Link className="block text-sm underline" to="/settings">Set a future exam date to plan revision</Link> :
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Preview revision plan · next 7 days</summary>
        <p className="my-3 text-muted-foreground">Prioritises missed questions and unfinished chapters. Sessions stop before the exam and fit your daily goal.</p>
        {proposed.length ? <>
          <ul className="mb-3 divide-y">{proposed.map(t=><li className="flex flex-wrap justify-between gap-2 py-2" key={t.id}><span>{t.date} · {t.title}</span><span>{t.durationMin} min</span></li>)}</ul>
          <Button onClick={()=>{
            tasksStore.set(rows=>[...rows,...proposed.filter(t=>!rows.some(r=>r.id===t.id))]);
            toast.success("Revision sessions added to your planner");
          }}>Add sessions to planner</Button>
        </> : <Link to="/planner" className="underline">No extra sessions needed or available. View planner</Link>}
      </details>}
  </section>;
}
