import { expect, it } from "vitest";
import { eligible, recommend, relevant, subjectsFor, target, type Prep } from "../lib/preparation";
import { missionTopic } from "../lib/learning";
import { type QuizAttempt } from "../lib/data/types";

const neet: Prep = { goal:"neet", board:"CBSE", includeBoards:true, examDate:"" };
const today = new Date(2026, 11, 20);
const missed: QuizAttempt = { id:"m1", subjectId:"physics", topicId:"forces", difficulty:"medium",
  correct:1,total:5,takenAt:"2026-12-10T10:00:00Z",isDemo:false };

it("keeps school subjects open and restricts exam defaults",()=>{
  expect(subjectsFor("cbse")).toHaveLength(6);
  expect(subjectsFor("jee").map(s=>s.id)).toEqual(["maths","physics","chemistry"]);
  expect(subjectsFor("jee-advanced")).toEqual(subjectsFor("jee"));
  expect(subjectsFor(target(neet)).map(s=>s.id)).toEqual(["biology","physics","chemistry"]);
  expect(eligible("jee","Class 9")).toBe(false);
  expect(eligible("neet","Class 11")).toBe(true);
  expect(eligible("cuet","Class 11")).toBe(false);
});

it("ignores demos and off-track attempts without deleting history",()=>{
  const rows: QuizAttempt[] = [missed, {...missed,isDemo:true}, {...missed,subjectId:"maths"}];
  expect(relevant(rows,neet)).toEqual([missed]);
  expect(rows).toHaveLength(3);
  expect(recommend(neet,"Class 11",rows,today)).toMatchObject({subject:"physics",reason:"Due for revision"});
  expect(recommend(neet,"Class 11",[],today)).toMatchObject({subject:"biology", count:5});
});

it("keeps cold-start daily missions in the selected stream",()=>{
  for(let i=1;i<=30;i++) expect(missionTopic([],new Date(2026,4,i),["biology"]).subjectId).toBe("biology");
});
