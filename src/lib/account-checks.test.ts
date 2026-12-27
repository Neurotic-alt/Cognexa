import {it,expect} from "vitest";
import {recentLogin,ownedFiles,canRefresh} from "./account-checks";
it("requires recent authentication, not just a refreshed token",()=>{
  expect(recentLogin([{method:"oauth",timestamp:999}],1000000)).toBe(true);
  expect(recentLogin([{method:"password",timestamp:400}],1000000)).toBe(false);
  expect(recentLogin([{method:"token_refresh",timestamp:999}],1000000)).toBe(false);
  expect(recentLogin(null,1000000)).toBe(false);
});
it("only builds paths within the authenticated folder",()=>{
  expect(ownedFiles("a",[{name:"notes.pdf"}])).toEqual(["a/notes.pdf"]);
  expect(()=>ownedFiles("a",[{name:"../b/notes.pdf"}])).toThrow();
});
it("keeps newer local edits and pending or failed saves",()=>{
  expect(canRefresh(1,2,false,false)).toBe(false);
  expect(canRefresh(1,1,true,false)).toBe(false);
  expect(canRefresh(1,1,false,true)).toBe(false);
  expect(canRefresh(1,1,false,false)).toBe(true);
});