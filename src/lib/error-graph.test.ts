import { expect, it } from "vitest";
import { errorGraph } from "./error-graph";
import type { QuizAttempt } from "./data/types";

const row: QuizAttempt = {id:"q", subjectId:"maths",topicId:"algebra",difficulty:"easy",correct:1,total:3,takenAt:"2026-01-01",isDemo:false};
it("excludes demo attempts and preserves unknown misses",()=>{
  expect(errorGraph([{...row,isDemo:true}],[])).toEqual([]);
  expect(errorGraph([row],[])[0]).toMatchObject({unknown:2,skipped:0,wrong:0});
});
it("keeps repeated misses after a perfect retake",()=>{
  const [n]=errorGraph([{...row,id:"q3",takenAt:"2026-01-03",correct:3},row,{...row,id:"q2",takenAt:"2026-01-02",wrong:0,skipped:2}],[]);
  expect(n).toMatchObject({clean:true,wrong:0,skipped:2,unknown:0});
  expect(n?.misses).toHaveLength(2);
  expect(n?.check?.[0]).toBe("Inverse operations");
});
it("keeps typed subjects distinct and prioritises wrong answers",()=>{
  const nodes=errorGraph([{...row,skipped:2}], [{id:"typed",total:3,correct:1,takenAt:row.takenAt,difficulty:"easy",subjectName:"Maths",topicName:"Algebra",wrong:2}]);
  expect(nodes).toHaveLength(2);
  expect(nodes[0]?.wrong).toBe(2);
});
