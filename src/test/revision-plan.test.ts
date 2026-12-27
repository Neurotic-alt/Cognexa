import { expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../lib/data/demo-data";
import type { StudentSettings } from "../lib/data/types";
import { chapters, revisionPlan, weeklyPrompt } from "../lib/revision-plan";
import { buildQuizPrompt } from "../lib/quiz-ai";
import { buildSystemPrompt } from "../lib/tutor-prompt";
import { EXAMS } from "../lib/study-context";

const settings: StudentSettings={...DEFAULT_SETTINGS,preparation:{goal:"sat",board:"Other",examDate:"2027-01-03",includeBoards:false}};
const today=new Date(2027,0,1);
it("respects exam dates, checked chapters, existing sessions and daily capacity",()=>{
  const first=chapters(settings)[0]!;
  const prefs={...settings,completedChapters:{sat:[first.id]}};
  const existing={id:"manual",title:"Personal",durationMin:50,date:"2027-01-01",done:false,subjectId:"maths" as const};
  const rows=revisionPlan(prefs,today,[existing],[]);
  expect(rows.map(t=>t.durationMin)).toEqual([10,30]);
  expect(rows.every(t=>t.title!=="Revise "+first.name)).toBe(true);
  expect(revisionPlan(prefs,today,rows,[])).toEqual([]);
  expect(revisionPlan(prefs,new Date(2027,0,3),[],[])).toEqual([]);
  expect(weeklyPrompt(prefs,today,[existing],[])).toBe("");
  const prompt=weeklyPrompt(prefs,today,[{...existing,done:true}],[]);
  expect(prompt).toContain("50 scheduled minutes");
  expect(prompt).not.toContain("Personal");
});
for(const exam of EXAMS) it("applies "+exam.label+" to both AI prompt paths",()=>{
  expect(buildSystemPrompt({mode:"explain",exam:exam.id,profile:settings})).toContain(exam.focus);
  expect(buildQuizPrompt([{subjectName:"Mathematics",topicId:"algebra",topicName:"Algebra",difficulty:"medium"}],5,{exam:exam.id,level:exam.defaultLevel})).toContain(exam.focus);
});
