import {subMonths} from "date-fns";
import type {ChatMessage} from "./companion";

// Live AI runs for signed-in students through the server functions only.
export function externalAIAllowed():boolean{return true}
export const localNotice="Live AI is on for signed-in students. Photos and prompts go to Google Gemini. Guests use the on-device study library.";
export function expireChats(rows:ChatMessage[],months:number|undefined,now:Date){
  if(!months || ![3,6,12].includes(months))return rows;
  const cutoff=subMonths(now,months).getTime();
  return rows.filter(row=>!row.createdAt||Date.parse(row.createdAt)>cutoff)
    .map(row=>row.createdAt?row:{...row,createdAt:now.toISOString()});
}
export function reviewDue(last:string|undefined,months:number|undefined,now:Date){
  return !!last && !!months && [3,6,12].includes(months) && Date.parse(last)<=subMonths(now,months).getTime();
}
