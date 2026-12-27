import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { settingsStore } from "@/lib/data/stores";
import { useStore } from "@/lib/store";
import { useSyncStatus, accountLoadBlocked } from "@/lib/data/cloud-sync";
import { goals, boards, levels, subjectsFor, eligible, recommend, target, type Prep } from "@/lib/preparation";
import type { StudentSettings, QuizAttempt } from "@/lib/data/types";
import { getSubject } from "@/lib/data/subjects";
import { daysUntil } from "@/lib/planner";
import { getExam, examFromLabel } from "@/lib/study-context";

const field = "mt-1 block min-h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-sm font-normal text-foreground";
export function initialPlan(s: StudentSettings): StudentSettings {
  if (s.preparation) return s;
  const level = s.yearGroup.replace(/^Year /,"Class ");
  const yearGroup = levels.includes(level) ? level : "Class 10";
  const exam = examFromLabel(s.curriculum);
  const goal = (exam === "jee" || exam === "neet" || exam === "jee-advanced" || exam === "cuet") && eligible(exam, yearGroup) ? exam : "school";
  return { ...s, yearGroup, preparation: { goal, board: boards.includes(s.curriculum) ? s.curriculum : "Other", includeBoards:false, examDate:"" } };
}

export function PlanFields({value, change}: {value:StudentSettings; change:(next:StudentSettings)=>void}) {
  const plan = value.preparation!;
  const update = (patch:Partial<Prep>, yearGroup = value.yearGroup) => {
    const next = { ...plan, ...patch };
    if (!eligible(next.goal, yearGroup)) next.goal = "school";
    if (next.goal !== plan.goal) next.examDate = "";
    if (["school","boards","other"].includes(next.goal) || yearGroup === levels[5]) next.includeBoards = false;
    change({ ...value, yearGroup, preparation: next, curriculum: next.board });
  };
  return <div className="grid min-w-0 gap-4 text-sm font-medium sm:grid-cols-2">
    <label>Class
      <select className={field} value={value.yearGroup} onChange={e=>update({},e.target.value)}>
        {levels.map(l=><option key={l}>{l}</option>)}
      </select>
    </label>
    <label>School board
      <select className={field} value={plan.board} onChange={e=>update({board:e.target.value})}>
        {boards.map(b=><option key={b}>{b}</option>)}
      </select>
    </label>
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-2">What are you preparing for?</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {(Object.keys(goals) as Prep["goal"][]).filter(g=>eligible(g,value.yearGroup)).map(g=>
          <button type="button" key={g} aria-pressed={g===plan.goal} onClick={()=>update({goal:g})}
            className="min-h-12 rounded-xl border px-2 py-2 text-sm transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">{goals[g]}</button>)}
      </div>
      <p className="mt-3 text-xs font-normal text-muted-foreground">{subjectsFor(target(plan)).map(s=>s.name).join(" · ")} · Custom subjects available</p>
    </fieldset>
    {!(["school","boards","other"].includes(plan.goal)) && value.yearGroup !== levels[5] &&
      <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={plan.includeBoards} onChange={e=>update({includeBoards:e.target.checked})}/>Also prepare for Boards</label>}
    <label className="min-w-0">Daily study goal
      <select className={field} value={value.dailyGoalMin} onChange={e=>change({...value,dailyGoalMin:Number(e.target.value)})}>
        {Array.from({length:16},(_,i)=>(i+1)*15).map(n=><option key={n} value={n}>{n} minutes</option>)}
      </select>
    </label>
    <label className="min-w-0">Exam date (optional)
      <input className={field} type="date" value={plan.examDate} onChange={e=>update({examDate:e.target.value})}/>
    </label>
  </div>;
}

export function PreparationGate({children}: {children:ReactNode}) {
  const sync = useSyncStatus();
  const settings = useStore(settingsStore);
  const [later,setLater] = useState(false);
  if (!settings || settings.preparation || sync.state === "guest" || later || accountLoadBlocked()) return <>{children}</>;
  if (sync.state === "loading") return <p role="status">Loading preferences…</p>;
  return <Setup initial={settings} later={()=>setLater(true)}/>;
}

function Setup({initial,later}:{initial: StudentSettings;later:()=>void}) {
  const [value,change] = useState(()=>initialPlan(initial));
  return <section className="surface-card mx-auto max-w-xl space-y-5 p-5 sm:p-8">
    <div><p className="text-xs font-semibold uppercase tracking-widest text-primary">Your study plan</p>
      <h1 className="mt-2 text-2xl font-semibold">What’s your next goal?</h1>
      <p className="mt-2 text-sm text-muted-foreground">Choose your subjects and practice level. You can change these in Settings without losing progress.</p>
    </div>
    <PlanFields value={value} change={change}/>
    <div className="flex flex-wrap justify-between gap-2">
      <Button variant="ghost" onClick={later}>Decide later</Button>
      <Button variant="hero" onClick={()=>settingsStore.set(current=>({...current, ...value}))}>Save my plan</Button>
    </div>
  </section>;
}

export function StudyPlan({settings, attempts, today}: {settings:StudentSettings;attempts:QuizAttempt[];today:Date}) {
  const plan = settings.preparation!;
  const next = recommend(plan, settings.yearGroup, attempts, today);
  const days = plan.examDate ? daysUntil(plan.examDate,today) : -1;
  const exam = target(plan);
  const subject = getSubject(next.subject);
  const topic = subject.topics.find(t=>t.name===next.topic);
  return <section className="surface-card mb-5 overflow-hidden bg-gradient-soft p-5 sm:p-6" aria-label="Your preparation plan">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-medium">{goals[plan.goal]} · {settings.yearGroup} · {plan.board}{days>=0 && (days===0 ? " · Exam today" : " · " + days + (days===1 ? " day left" : " days left"))}</p>
      <Link to="/settings" className="text-xs font-medium underline">Edit plan</Link>
    </div>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">{next.reason} · {subject.name}</p>
        <h2 className="mt-1 text-xl font-semibold">{next.topic}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{exam==="neet" ? "Recall NCERT facts, then apply them to multiple-choice questions." : exam==="jee-advanced" ? "Combine concepts and check each assumption." : exam==="jee" ? "Build speed and accuracy with numerical problems." : "Review the fundamentals and check your understanding."}</p>
      </div>
      <Button asChild variant="hero"><Link to="/quiz" search={{subject:subject.id,...(topic ? {topic:topic.id} : {customTopic:next.topic}),count:next.count}}>Practise {next.count} questions</Link></Button>
    </div>
    {plan.includeBoards && <p className="mt-4 border-t pt-3 text-sm">Also preparing for {plan.board} Boards · Switch from {getExam(exam).label} in Quiz Studio or Companion.</p>}
  </section>;
}
