import { expect, it } from "vitest";
import { switchProfile, eligible, recommend, relevant, subjectsFor, target, type Prep } from "../lib/preparation";
import { missionTopic } from "../lib/learning";
import { type QuizAttempt } from "../lib/data/types";

const neet: Prep = { goal:"neet", board:"CBSE", includeBoards:true, examDate:"" };
const today = new Date(2026, 11, 20);
const missed: QuizAttempt = { id:"m1", subjectId:"physics", topicId:"forces", difficulty:"medium",
  correct:1,total:5,takenAt:"2026-12-10T10:00:00Z",isDemo:false };

it("keeps school subjects open and restricts exam defaults",()=>{
  expect(subjectsFor("mht-cet").map(s=>s.id)).toEqual(["maths","physics","chemistry","biology"]);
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

it("keeps profile dates, study time and exam recommendations separate",()=>{
  const base = {preparation:neet, yearGroup:"Class 11", dailyGoalMin:45,sessionLengthMin:15} as import("../lib/data/types").StudentSettings;
  const sat = switchProfile(base,"sat");
  const act = switchProfile({...sat, dailyGoalMin:90, preparation:{...sat.preparation!,examDate:"2027-05-01"}},"act");
  expect(act.preparation?.examDate).toBe("");
  expect(switchProfile(act,"neet").dailyGoalMin).toBe(45);
  const restored = switchProfile(act,"sat");
  expect(restored.preparation?.examDate).toBe("2027-05-01");
  expect(restored.dailyGoalMin).toBe(90);
  expect(relevant([{...missed,subjectId:"english",exam:"ACT"}],restored.preparation)).toEqual([]);
});
