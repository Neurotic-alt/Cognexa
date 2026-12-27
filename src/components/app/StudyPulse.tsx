import {useEffect,useState} from "react";
import {Link} from "@tanstack/react-router";
import {alerts,calendar,readiness} from "@/lib/study-upgrades";
import {subjectsFor,target} from "@/lib/preparation";
import {toISODate} from "@/lib/planner";
import {weeklyPrompt} from "@/lib/revision-plan";
import type {StudentSettings,QuizAttempt,StudyTask,ExamDate} from "@/lib/data/types";

export function DashboardUpdates(){
  const [available,setAvailable]=useState(false);
  useEffect(()=>{
    const current=document.querySelector('meta[name="cognexa-release"]')?.getAttribute("content");
    if(!import.meta.env.PROD || !current) return;
    const controller=new AbortController();
    let busy=false;
    async function check(){
      if(document.hidden || busy || !navigator.onLine) return;
      busy=true;
      try{
        const response=await fetch("/",{cache:"no-store",signal:controller.signal});
        if(!response.ok)return;
        const html=await response.text();
        const next=html.match(/<meta[^>]*name="cognexa-release"[^>]*content="(\d+)"/)?.[1];
        if(!next || Number(next)<=Number(current) || controller.signal.aborted) return;
        setAvailable(true);
        if(location.pathname==="/" && !document.hidden && !document.querySelector('[role="dialog"],[role="alertdialog"],textarea,input:focus,[contenteditable=true]') &&
          document.activeElement===document.body && sessionStorage.getItem("cognexa-refresh")!==next){
          sessionStorage.setItem("cognexa-refresh",next);
          location.reload();
        }
      }catch{/* Stay on the current page when offline. */}finally{busy=false}
    }
    document.addEventListener("visibilitychange",check);
    window.addEventListener("online",check);
    const timer=setInterval(check,15*60*1000);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",check);window.removeEventListener("online",check)};
  },[]);
  return available?<button className="mb-3 underline" onClick={()=>location.reload()}>Update available · Reload Cognexa</button>:null;
}

export function StudyPulse({settings,today,rows,tasks,exams}:{settings:StudentSettings;today:Date;rows:QuizAttempt[];tasks:StudyTask[];exams:ExamDate[]}){
  const plan=settings.preparation;
  const scores=subjectsFor(plan?target(plan):undefined).map(s=>({name:s.name,...readiness(s,rows)}));
  const items=alerts(today,tasks,exams,plan?.examDate);
  const report=weeklyPrompt(settings,today,tasks,rows);
  const [message,setMessage]=useState("");
  const [enabled,enable]=useState(false);
  const key=toISODate(today);
  useEffect(()=>{try{enable(localStorage.getItem("study-alerts")==="on")}catch{}},[]);
  const urgent=items.filter(i=>i.date===key || i.kind==="Exam").length;
  useEffect(()=>{
    if(!enabled || !urgent || !("Notification" in window) || Notification.permission!=="granted" || !("serviceWorker" in navigator))return;
    let active=true;
    void navigator.serviceWorker.ready.then(async reg=>{
      if(!active || localStorage.getItem("study-alert-day")===key)return;
      await reg.showNotification("Cognexa",{body:"Your study plan has reviews or upcoming exams. Open your planner to check.",tag:"study-day"});
      localStorage.setItem("study-alert-day",key);
    }).catch(()=>setMessage("Could not show a notification. Calendar reminders are still available."));
    return ()=>{active=false};
  },[enabled,urgent,key]);
  async function toggle(){
    try{
      if(!enabled && (!("Notification" in window) || !("serviceWorker" in navigator) || await Notification.requestPermission()!=="granted")){
        setMessage("Notifications unavailable. Use calendar reminders instead.");return;
      }
      localStorage.setItem("study-alerts",enabled?"off":"on");enable(!enabled);setMessage("");
    }catch{setMessage("Notifications unavailable on this device.")}
  }
  return <section className="surface-card mb-5 space-y-4 p-5">
    <h2 className="text-lg font-semibold">Exam readiness</h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{scores.map(s=><div key={s.name}>
      <div className="flex justify-between gap-2 text-sm"><strong>{s.name}</strong><span>{s.score===null?s.total+"/5 questions":s.score+"% · "+s.total+" questions"}</span></div>
      <div className="mt-2 h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:(s.score??0)+"%"}}/></div>
    </div>)}</div>
    <p className="text-xs text-muted-foreground">Practice accuracy across your latest 10 topic attempts per subject. Scores start at five questions and don’t predict exam marks.</p>
    <details className="border-t pt-3"><summary className="cursor-pointer font-medium">Study reminders · {items.length} due or coming up</summary>
      <ul className="my-3 max-h-48 overflow-auto text-sm">{items.map((i,k)=><li key={k} className="break-words py-1">{i.date} · {i.kind} · {i.title}</li>)}</ul>
      <p className="text-sm text-muted-foreground">One device alert per day when you open this dashboard with reviews due or an exam within seven days. Import the calendar for 8 am reminders outside Cognexa. Today’s late reminders use the next five minutes. Exams get a day’s notice when possible. Calendar copies won’t update automatically.</p>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <button className="underline" onClick={toggle}>{enabled?"Disable device alerts":"Enable device alerts"}</button>
        {!!items.length && <a className="underline" download="cognexa.ics" href="#" onClick={e=>{e.currentTarget.href="data:text/calendar;charset=utf-8,"+encodeURIComponent(calendar(items,new Date()))}}>Download calendar reminders</a>}
        <Link className="underline" to="/planner">Open planner</Link>
      </div><p role="status">{message}</p>
    </details>
    <div className="border-t pt-3">{report?<Link className="font-medium underline" to="/companion" search={{weekly:"yes"}}>Review weekly AI report draft →</Link>:<span className="text-sm">Complete a task or a subject quiz this week to unlock your weekly report.</span>}</div>
  </section>;
}
