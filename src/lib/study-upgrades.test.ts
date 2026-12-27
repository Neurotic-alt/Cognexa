import {it,expect} from "vitest";
import {adaptive,readiness,alerts,calendar} from "./study-upgrades";
import {QUESTION_BANK} from "./data/question-bank";
import {getSubject} from "./data/subjects";
import type {QuizAttempt} from "./data/types";
const row:QuizAttempt={id:"a",subjectId:"maths",topicId:"geometry",difficulty:"easy",takenAt:"2026-12-22",isDemo:false,total:5,correct:2};
it("targets weak topics without duplicate questions",()=>{
  const result=adaptive(QUESTION_BANK,[row]);
  expect(result[0]?.topicId).toBe("geometry");
  expect(new Set(result.map(q=>q.id)).size).toBe(10);
});
it("requires evidence for a readiness score",()=>{
  expect(readiness(getSubject("maths"),[row]).score).toBe(40);
  expect(readiness(getSubject("maths"),[{...row,isDemo:true}]).score).toBeNull();
});
it("excludes completed tasks and keeps private titles out of calendar exports",()=>{
  const today=new Date(2026,11,22);
  const list=alerts(today,[{id:"a",date:"2026-12-22",title:"private",subjectId:"maths",done:true,durationMin:5}],[{id:"b",date:"2026-12-24",subjectId:"maths",title:"private"}]);
  expect(list).toHaveLength(1);
  expect(calendar(list,today)).toContain("TRIGGER:-P1D");
  expect(calendar(list,today)).not.toContain("private");
});