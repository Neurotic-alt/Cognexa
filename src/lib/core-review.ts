import {errorGraph} from "./error-graph";
import type {QuizAttempt, CustomQuizAttempt} from "./data/types";
import {SUBJECTS} from "./data/subjects";

export function reviewPlan(rows:QuizAttempt[],custom:CustomQuizAttempt[]){
  const open=errorGraph(rows,custom).filter(n=>!n.clean);
  const node=open[0];
  if(!node)return;
  const {last,subjectId,subject,topic}=node;
  const id="topicId" in last?last.topicId:"";
  const known=SUBJECTS.find(s=>s.id===subjectId)?.topics.some(t=>t.id===id);
  const guidance={
    "Calculation":"Write the units beside every value. Estimate the answer, then check it by reversing the last calculation.",
    "Misread":"Before calculating, underline the quantity requested. Check the direction of any ratio and the required units.",
    "Concept gap":"Explain the underlying rule in one sentence before trying the question again.",
    "Time pressure":"Solve one example untimed first. On the next attempt, mark slow questions and return to them at the end."
  };
  const advice=last.reflection?guidance[last.reflection]:node.skipped>node.wrong?
    "Start with a skipped problem. Write the first step without a timer, then finish the calculation.":
    "Explain why your previous choice failed. Solve a similar question before looking at the options.";
  const search={...(subjectId?{subject:subjectId}:{customSubject:subject}),
    ...(known?{topic:id}:{customTopic:topic}),count:5};
  return {node,advice,search,remaining:open.length};
}
