import {subMonths} from "date-fns";
import type {ChatMessage} from "./companion";

// The mixed-age app must not forward student content to external models.
export function externalAIAllowed():boolean{return false}
export const localNotice="Live AI is paused for this student audience. Use sample quizzes or create recall cards in a University or Single subject profile.";
export function expireChats(rows:ChatMessage[],months:number|undefined,now:Date){
  if(!months || ![3,6,12].includes(months))return rows;
  const cutoff=subMonths(now,months).getTime();
  return rows.filter(row=>!row.createdAt||Date.parse(row.createdAt)>cutoff)
    .map(row=>row.createdAt?row:{...row,createdAt:now.toISOString()});
}
export function reviewDue(last:string|undefined,months:number|undefined,now:Date){
  return !!last && !!months && [3,6,12].includes(months) && Date.parse(last)<=subMonths(now,months).getTime();
}
