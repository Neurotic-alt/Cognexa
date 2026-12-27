import { addDays } from "date-fns";
import { daysUntil, toISODate } from "./planner";
import { goals, subjectsFor, target } from "./preparation";
import type { StudentSettings, QuizAttempt, StudyTask, SubjectId } from "./data/types";

export type Chapter = {id:string; name:string; subjectId:SubjectId};
export function chapters(s:StudentSettings): Chapter[] {
  const p=s.preparation;
  if (!p) return [];
  const sections:Partial<Record<SubjectId,string[]>> = p.goal==="sat" ? {
    english:["Information and ideas","Craft and structure","Expression of ideas","Standard English conventions"],
    maths:["Algebra","Advanced math","Problem-solving and data analysis","Geometry and trigonometry"]
  } : p.goal==="act" ? {
    english:["English conventions","Production of writing","Reading comprehension","Integration of ideas","Optional science reasoning","Optional writing"],
    maths:["Algebra","Functions","Geometry","Statistics and probability"]
  } : ["jee","jee-advanced","neet"].includes(p.goal) ? {
    maths:["Sets and functions","Quadratic equations","Sequences and series","Trigonometry","Coordinate geometry","Calculus","Vectors and 3D geometry","Probability"],
    physics:["Kinematics","Laws of motion","Work and energy","Rotational motion","Thermodynamics","Electrostatics","Current electricity","Magnetism","Optics","Modern physics"],
    chemistry:["Mole concept","Atomic structure","Chemical bonding","Equilibrium","Thermodynamics","Organic chemistry","Coordination compounds","Electrochemistry"],
    biology:["Cell biology","Plant physiology","Human physiology","Genetics","Evolution","Reproduction","Biotechnology","Ecology"]
  } : {};
  const base=subjectsFor(target(p)).flatMap(subject=>
    (sections[subject.id] ?? subject.topics.map(t=>t.name)).map(name=>({name,subjectId:subject.id,id:subject.id+"/"+name})));
  const extra = s.extraChapters?.[p.goal] ?? [];
  return [...base,...extra.map(t=>({...t,id:t.subjectId+"/"+t.name}))];
}

export function revisionPlan(s:StudentSettings, today:Date, tasks:StudyTask[], attempts:QuizAttempt[]): StudyTask[] {
  const p=s.preparation;
  if(!p?.examDate) return [];
  const completed=s.completedChapters?.[p.goal] ?? [];
  const scores=new Map<string,number>();
  for(const a of attempts) if(!a.isDemo) scores.set(a.subjectId,(scores.get(a.subjectId)??0)+a.total-a.correct);
  const topics=chapters(s).filter(t=>!completed.includes(t.id))
    .sort((a,b)=>(scores.get(b.subjectId)??0)-(scores.get(a.subjectId)??0));
  const result:StudyTask[]=[];
  const days=Math.min(7,daysUntil(p.examDate,today));
  for(let i=0;i<days && result.length<topics.length;i++){
    const date=toISODate(addDays(today,i));
    const existing=tasks.filter(t=>t.date===date && !t.id.startsWith("demo_"));
    const id="revision-"+p.goal+"-"+date;
    const durationMin=Math.min(s.sessionLengthMin,s.dailyGoalMin-existing.reduce((n,t)=>n+t.durationMin,0));
    if(durationMin<5 || existing.some(t=>t.id===id)) continue;
    const chapter=topics.find(t=>![...tasks,...result].some(r=>r.subjectId===t.subjectId && r.title==="Revise "+t.name && (!r.done || r.date>=toISODate(today))));
    if(!chapter) break;
    result.push({id,date,subjectId:chapter.subjectId,title:"Revise "+chapter.name,durationMin,done:false});
  }
  return result;
}

export function weeklyPrompt(s:StudentSettings, today:Date, tasks:StudyTask[], rows:QuizAttempt[]) {
  const start=toISODate(addDays(today,-6)), end=toISODate(today);
  const done=tasks.filter(t=>t.done && !t.id.startsWith("demo_") && t.date>=start && t.date<=end);
  const tags=new Map<string,number>();
  let wrong=0, skipped=0;
  const stats=new Map<string,{correct:number;total:number}>();
  for(const a of rows) {
    const when=new Date(a.takenAt);
    if(a.isDemo || !Number.isFinite(+when) || toISODate(when)<start || toISODate(when)>end) continue;
    if(a.reflection)tags.set(a.reflection,(tags.get(a.reflection)??0)+1);
    wrong+=a.wrong??0;
    skipped+=a.skipped??0;
    const row=stats.get(a.subjectId)??{correct:0,total:0};
    row.correct+=a.correct;row.total+=a.total;stats.set(a.subjectId,row);
  }
  if(!done.length && !stats.size) return "";
  return "Write my weekly performance report for "+(s.preparation ? goals[s.preparation.goal] : "school")+
    ". Last 7 days: "+done.length+" planned tasks completed, "+done.reduce((n,t)=>n+t.durationMin,0)+
    " scheduled minutes completed. Built-in quiz scores: "+([...stats].map(([id,v])=>id+" "+v.correct+"/"+v.total).join(", ")||"none")+
    ". Recorded wrong "+wrong+", skipped "+skipped+". Self-reported reasons: "+([...tags].map(([k,v])=>k+" "+v).join(", ")||"none")+
    ". Give a seven-day revision schedule. Distinguish reported causes from guesses. Use only these figures. Identify strengths, gaps and three concrete next steps. Mention limited evidence.";
}
