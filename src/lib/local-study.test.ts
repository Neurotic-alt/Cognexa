import {it,expect} from "vitest";
import {localLookup,courseQuiz} from "./local-study";
const a={course:"Finance",id:"a",question:"Define interest",answer:"Cost of borrowing",streak:0,due:"2026-12-27"};
const b={...a,id:"b",question:"Define equity",answer:"Ownership"};
it("separates courses and requires distinct answers",()=>{
  expect(courseQuiz([a,{...b,course:"Other"}],"Finance")).toHaveLength(0);
  expect(courseQuiz([a,b],"Finance")[0]?.options).toEqual([a.answer,b.answer]);
});
it("uses supplied card content and returns no fabricated result",()=>{
  expect(localLookup("equity",[b])[0]?.detail).toBe("Ownership");
  expect(localLookup("zzzyyyxx",[])).toHaveLength(0);
});