import {it,expect,vi} from "vitest";
import {confirmUpload} from "./confirm-upload";
it("retains file 50 and rolls back concurrent excess",async()=>{
  const undo=vi.fn(async()=>true);
  await confirmUpload(async()=>50,undo);
  expect(undo).not.toHaveBeenCalled();
  await expect(confirmUpload(async()=>51,undo)).rejects.toThrow("Library full");
  expect(undo).toHaveBeenCalledTimes(1);
});
it("handles failed verification without claiming the file was saved",async()=>{
  await expect(confirmUpload(async()=>undefined,async()=>true)).rejects.toThrow("unavailable");
  await expect(confirmUpload(async()=>51,async()=>false)).rejects.toThrow("Refresh");
});
