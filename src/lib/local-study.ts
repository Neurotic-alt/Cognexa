import {QUESTION_BANK} from "./data/question-bank";
import {getTopicName} from "./data/subjects";
import type {RecallCard,QuizQuestion} from "./data/types";

export function localLookup(input:string,cards:RecallCard[]){
  const words=[...new Set(input.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[])]
    .filter(w=>!"the and this are can how what explain give about from with for answer which please".split(" ").includes(w));
  const library=[
    ...cards.map(c=>({topic:c.course,prompt:c.question,detail:c.answer,source:"Your recall cards"})),
    ...QUESTION_BANK.map(q=>({topic:getTopicName(q.subjectId,q.topicId),prompt:q.prompt,detail:q.explanation,source:"Sample library"}))
  ];
  const ranked=library.map(row=>({...row,score:words.reduce((n,w)=>n+(row.topic.toLowerCase().includes(w)?3:0)+(row.prompt.toLowerCase().includes(w)?2:0)+(row.detail.toLowerCase().includes(w)?1:0),0)}))
    .filter(row=>row.score>0).sort((a,b)=>b.score-a.score);
  return ranked.slice(0,3);
}

export function courseQuiz(cards:RecallCard[],course:string):QuizQuestion[]{
  const own=cards.filter(c=>c.course===course);
  const answers=[...new Set(own.map(c=>c.answer))];
  if(answers.length<2)return [];
  return own.slice(0,10).map(card=>({
    id:card.id,subjectId:"maths",subjectLabel:course,topicId:"Recall cards",difficulty:"medium",
    prompt:card.question,options:[card.answer,...answers.filter(a=>a!==card.answer).slice(0,3)],
    answerIndex:0,explanation:card.answer
  }));
}
