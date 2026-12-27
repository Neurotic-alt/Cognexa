import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {settingsStore} from "@/lib/data/stores";
import {goals,switchProfile,type Prep} from "@/lib/preparation";
import type {StudentSettings,RecallCard} from "@/lib/data/types";
import {newId,toISODate} from "@/lib/planner";
import {addDays} from "date-fns";
import {Button} from "@/components/ui/button";

const input="w-full min-w-0 rounded-xl border bg-background px-3 py-2 text-base";
export function Campus({settings,today}:{settings:StudentSettings;today:Date}){
  const plan=settings.preparation!;
  const single=plan.goal==="subject";
  const courses=(single?[plan.programme]:plan.courses?.split(",")??[]).map(c=>c?.trim()).filter((c):c is string=>!!c);
  const [selected,choose]=useState("");
  const course=courses.find(c=>c===selected)??courses[0]??"";
  const [question,ask]=useState("");
  const [answer,respond]=useState("");
  const [revealed,reveal]=useState(false);
  const [later,showLater]=useState(false);
  const day=toISODate(today);
  const cards=plan.cards??[];
  const active=cards.filter(c=>c.course===course).sort((a,b)=>a.due.localeCompare(b.due));
  const due=active.filter(c=>c.due<=day);
  const next=due[0]??(later?active[0]:undefined);
  function edit(change:(list:RecallCard[])=>RecallCard[]){
    settingsStore.set(s=>s.preparation?.goal===plan.goal?{...s,preparation:{...s.preparation,cards:change(s.preparation.cards??[])}}:s);
    reveal(false);showLater(false);
  }
  function grade(card:RecallCard,known:boolean){
    const streak=known?card.streak+1:0;
    const due=toISODate(addDays(today,known?Math.min(30,2**streak):1));
    edit(list=>list.map(c=>c.id===card.id?{...c,streak,due}:c));
  }
  return <div className="space-y-5 break-words">
    <section className="surface-card bg-gradient-soft space-y-3 p-5">
      <p className="text-xs uppercase tracking-widest">{goals[plan.goal]} · {single?"Independent study":plan.term||"My courses"}</p>
      <h1 className="text-3xl font-semibold">{plan.programme||"Choose a focus"}</h1>
      {plan.examDate && <p>Target date · {plan.examDate}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {!!settings.examProfiles?.length && <select aria-label="Switch profile" className="max-w-full rounded-lg border bg-background p-2" value={plan.goal} onChange={e=>{const goal=e.target.value as Prep["goal"];settingsStore.set(s=>switchProfile(s,goal))}}>
          {[plan,...settings.examProfiles.map(p=>p.plan)].map(p=><option key={p.goal} value={p.goal}>{goals[p.goal]}</option>)}
        </select>}
        <Link className="underline" to="/settings">Edit study profile</Link>
      </div>
    </section>
    {course && <>
      <div className="flex flex-wrap gap-2">{[...new Set(courses)].map(c=><button key={c} className="max-w-full rounded-xl border px-4 py-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={course===c} onClick={()=>{choose(c);reveal(false);showLater(false)}}>{c} · {cards.filter(k=>k.course===c&&k.due<=day).length} due</button>)}</div>
      {new Set(active.map(c=>c.answer)).size>=2 && <Link className="inline-block rounded-xl bg-primary px-4 py-3 text-primary-foreground" to="/quiz">Quiz from your cards</Link>}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-card min-w-0 space-y-4 p-5">
          <p className="text-sm text-muted-foreground">{course} · {active.length} cards · {due.length} due</p>
          {next?<><h2 className="text-xl font-semibold whitespace-pre-wrap">{next.question}</h2>
            {!revealed?<Button onClick={()=>reveal(true)}>Reveal answer</Button>:<>
              <p className="whitespace-pre-wrap rounded-xl bg-muted p-4">{next.answer}</p>
              <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>grade(next,false)}>Review tomorrow</Button><Button onClick={()=>grade(next,true)}>Got it</Button></div>
            </>}
          </>:active.length?<><h2 className="text-xl font-semibold">All caught up</h2><p>Next review · {active[0]?.due}</p><Button variant="outline" onClick={()=>showLater(true)}>Review early</Button></>:<><h2 className="text-xl font-semibold">Start with one idea</h2><p>Turn a lecture, reading or worked example into a question. Recall the answer before revealing it.</p></>}
        </section>
        <form className="surface-card min-w-0 space-y-3 p-5" onSubmit={e=>{
          e.preventDefault();if(!question.trim()||!answer.trim()||cards.length>=300)return;
          const card={id:newId("recall"),course,question:question.trim(),answer:answer.trim(),due:day,streak:0};
          edit(list=>[...list,card]);ask("");respond("");
        }}>
          <h2 className="text-lg font-semibold">Add a recall card</h2>
          <label className="block">Question<input className={input} maxLength={300} required value={question} onChange={e=>ask(e.target.value)}/></label>
          <label className="block">Answer<textarea className={input} maxLength={1500} required value={answer} onChange={e=>respond(e.target.value)}/></label>
          <Button type="submit" disabled={!question.trim()||!answer.trim()||cards.length>=300}>Save card</Button>
          <p className="text-xs text-muted-foreground">{cards.length}/300 cards · Save two distinct answers to unlock a quiz. Correct recalls extend the next interval from 2 to 30 days.</p>
        </form>
      </div>
    </>}
    {!!cards.length && <details className="surface-card p-4"><summary className="cursor-pointer">All saved cards · {cards.length}</summary>
      {cards.map(c=><div className="border-t py-3" key={c.id}><strong>{c.course}</strong> · {c.question}<p className="text-sm">{c.answer}</p><button className="mt-2 text-sm underline" onClick={()=>{if(window.confirm("Remove this recall card?"))edit(list=>list.filter(k=>k.id!==c.id))}}>Remove card</button></div>)}
    </details>}
    <Link to="/planner" className="inline-block underline">Open revision planner</Link>
  </div>
}
