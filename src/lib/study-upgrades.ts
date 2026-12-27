import type {QuizAttempt,QuizQuestion,Subject,StudyTask,ExamDate} from "./data/types";
import {errorGraph} from "./error-graph";
import {toISODate} from "./planner";
import {addDays} from "date-fns";

export function readiness(subject:Subject, rows:QuizAttempt[]){
  const recent=rows.filter(r=>r.subjectId===subject.id && !r.isDemo && r.total>0)
    .sort((a,b)=>b.takenAt.localeCompare(a.takenAt)).slice(0,10);
  const total=recent.reduce((n,r)=>n+r.total,0);
  const correct=recent.reduce((n,r)=>n+r.correct,0);
  return {total,score:total>=5?Math.round(100*correct/total):null};
}

// Take up to six targeted questions, cycling through weak topics first.
export function adaptive(pool:QuizQuestion[],rows:QuizAttempt[]){
  const buckets=errorGraph(rows,[]).filter(n=>!n.clean).map(n=>{
    const r=n.last;
    return "topicId" in r ? pool.filter(q=>q.subjectId===r.subjectId && q.topicId===r.topicId)
      .sort((a,b)=>Number(!!r.missedQuestionIds?.includes(b.id))-Number(!!r.missedQuestionIds?.includes(a.id))) : [];
  });
  const chosen=new Map<string,QuizQuestion>();
  for(let i=0;i<6;i++){
    for(const bucket of buckets){
      const q=bucket[i];
      if(q) chosen.set(q.id,q);
      if(chosen.size===6) break;
    }
    if(chosen.size===6) break;
  }
  for(const q of pool){
    if(chosen.size===10) break;
    chosen.set(q.id,q);
  }
  return [...chosen.values()];
}

export const connections:Record<string,[string,string]>={
  reactions:["atoms","Use atom counts to check both sides of an equation before balancing it."],
  atoms:["reactions","Track an element through a reaction to practise counting atoms."],
  forces:["algebra","Rearrange F = ma to find the unknown before substituting values."],
  electricity:["algebra","Rearrange V = IR before calculating current or resistance."],
  algebra:["geometry","Apply inverse operations to find a missing angle from an equation."],
  geometry:["algebra","Write the angle sum as an equation and isolate the missing angle."],
  ecology:["cells","Connect energy in food chains to photosynthesis inside plant cells."],
  cells:["ecology","Trace the glucose made in a plant cell through a food chain."],
  literature:["grammar","Look at how punctuation changes the pace of a passage."],
  grammar:["literature","Compare two ways to punctuate a line and describe how its tone changes."],
  ww1:["civil-rights","Compare a wartime protest with a later civil rights protest using primary sources."],
  "civil-rights":["ww1","Compare rights debates during World War I with a later civil rights campaign."],
};

export function alerts(today:Date,tasks:StudyTask[],exams:ExamDate[],examDate?:string){
  const now=toISODate(today), limit=toISODate(addDays(today,7));
  const items=tasks.filter(t=>!t.done&&!t.id.startsWith("demo_")&&t.date<=limit)
    .map(t=>({title:t.title,date:t.date<now?now:t.date,kind:t.date<now?"Overdue":"Review"}));
  for(const e of exams) if(!e.id.startsWith("demo_")&&e.date>=now&&e.date<=limit)
    items.push({title:e.title,date:e.date,kind:"Exam"});
  if(examDate && examDate>=now && examDate<=limit && !items.some(i=>i.kind==="Exam"&&i.date===examDate))
    items.push({title:"Target exam",date:examDate,kind:"Exam"});
  return items.sort((a,b)=>a.date.localeCompare(b.date));
}

export function calendar(items:ReturnType<typeof alerts>,now:Date){
  const stamp=now.toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Cognexa//Study//EN",...items.flatMap((item,i)=>{
    const day=item.date.replaceAll("-","");
    const later=new Date(now.getTime()+5*60000);
    const sameDay=item.date===toISODate(now);
    const start=sameDay && (later.getHours()>=8 || toISODate(later)!==item.date) ? toISODate(later).replaceAll("-","")+"T"+String(later.getHours()).padStart(2,"0")+String(later.getMinutes()).padStart(2,"0")+"00" : day+"T080000";
    return ["BEGIN:VEVENT","UID:"+stamp+"-"+i+"@cognexaai.lovable.app","DTSTAMP:"+stamp,
      "DTSTART:"+start,"DURATION:PT15M","SUMMARY:Cognexa "+item.kind+" reminder",
      "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:Check Cognexa",item.kind==="Exam"&&item.date>toISODate(now) && (item.date>toISODate(addDays(now,1)) || now.getHours()<8)?"TRIGGER:-P1D":"TRIGGER:PT0M","END:VALARM","END:VEVENT"];
  }),"END:VCALENDAR",""].join("\r\n");
}
