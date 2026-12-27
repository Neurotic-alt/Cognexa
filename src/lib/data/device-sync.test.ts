// @vitest-environment jsdom
import {vi,it,expect,afterEach} from "vitest";
const remote=vi.hoisted(()=>{
  const rows=new Map<string,unknown>();
  const insert=vi.fn(async (_record:unknown)=>({error:null}));
  const db={
    auth:{getUser:async()=>({data:{user:{id:"student-a"}}})},
    from:()=>({
      insert,
      select:()=>({eq:(_c:string,uid:string)=>({in:(_key:string,keys:string[])=>Promise.resolve({
        data:keys.filter(k=>rows.has(uid+k)).map(key=>({key,data:rows.get(uid+key)})),error:null
      })})}),
      upsert:async(row:{user_id:string;key:string;data:unknown})=>{
        rows.set(row.user_id+row.key,row.data);return {error:null};
      }
    })
  };
  return {rows,db,insert};
});
vi.mock("./backend",()=>({backend:()=>remote.db}));
import {startSync,stopSync} from "./cloud-sync";
import {allTasksStore,submitAIReport} from "./stores";
const task={title:"Review",id:"r",date:"2026-12-27",done:false,durationMin:10,subjectId:"physics" as const};
afterEach(()=>{stopSync({clearLocal:true});vi.useRealTimers();remote.rows.clear();localStorage.clear()});
it("imports a second session's save, preserves edits during refresh and isolates logins",async()=>{
  vi.useFakeTimers();
  window.history.replaceState(null,"","/");
  Object.defineProperty(document,"hidden",{value:false,configurable:true});
  remote.rows.set("atasks",[]);
  await startSync("a",null);
  await vi.advanceTimersByTimeAsync(1000);
  remote.rows.set("atasks",[task]);
  window.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(10);
  expect(allTasksStore.get()).toEqual([task]);
  remote.rows.set("atasks",[]);
  window.dispatchEvent(new Event("focus"));
  allTasksStore.set(()=>[{...task,title:"New edit"}]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(remote.rows.get("atasks")).toEqual([{...task,title:"New edit"}]);
  remote.rows.set("btasks",[]);
  await startSync("b",null);
  expect(allTasksStore.get()).toEqual([]);
});
it("reports only the selected excerpt with account ownership",async()=>{
  await submitAIReport("Quiz","Incorrect answer","  Excerpt  ");
  expect(remote.insert).toHaveBeenCalledWith(expect.objectContaining({
    user_id:"student-a",key:expect.stringMatching(/^ai-report-/),
    data:expect.objectContaining({excerpt:"Excerpt",source:"Quiz"})
  }));
});
