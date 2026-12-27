import {it,expect} from "vitest";
import {expireChats,reviewDue,externalAIAllowed} from "./study-privacy";
import type {ChatMessage} from "./companion";
const old:ChatMessage={role:"student",id:"old",text:"example",createdAt:"2025-04-01"};
const recent:ChatMessage={role:"student",id:"new",text:"example"};
const now=new Date("2026-12-27T12:30:00Z");
it("does not allow external AI on mixed-age profiles",()=>expect(externalAIAllowed()).toBe(false));
it("retains undated messages and expires only with explicit selection",()=>{
  expect(expireChats([old],0,now)).toHaveLength(1);
  expect(expireChats([old,recent],3,now)).toEqual([{...recent,createdAt:now.toISOString()}]);
});
it("shows inactivity reminders only after the selected interval",()=>{
  expect(reviewDue(old.createdAt,0,now)).toBe(false);
  expect(reviewDue(old.createdAt,12,now)).toBe(true);
  expect(reviewDue(now.toISOString(),3,now)).toBe(false);
});