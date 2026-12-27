import {it,expect,vi} from "vitest";
const fixture=vi.hoisted(()=>{
  const uid="12bd1265-b7df-42e6-b709-7cf7799d2fd1";
  const owner={data:{user:{id:uid}},error:null};
  const remove=vi.fn(async()=>({error:null}));
  const deleteUser=vi.fn(async()=>({error:null}));
  const eq=vi.fn(async()=>({error:null}));
  const list=vi.fn();
  return {uid,remove,deleteUser,eq,list,admin:{
    auth:{getUser:async()=>owner,admin:{getUserById:async()=>owner,deleteUser}},
    storage:{from:()=>({list,remove})},
    from:()=>({delete:()=>({eq})})
  }};
});
vi.mock("@tanstack/react-start",()=>({createServerFn:()=>({middleware:()=>({inputValidator:(parse:(x:unknown)=>unknown)=>({
  handler:(run:(x:unknown)=>unknown)=>(input:unknown)=>run({data:parse(input),context:{userId:fixture.uid,claims:{amr:[{method:"oauth",timestamp:Date.now()/1000}]}}})
})})})}));
vi.mock("@/integrations/supabase/auth-middleware",()=>({requireSupabaseAuth:{}}));
vi.mock("@/integrations/supabase/client.server",()=>({supabaseAdmin:fixture.admin}));
vi.mock("@tanstack/react-start/server",()=>({getRequest:()=>new Request("https://example.org",{headers:{authorization:"Bearer fixture"}})}));
import {deleteSelf} from "./delete-self.functions";
const call=deleteSelf as unknown as (input:unknown)=>Promise<{status:string}>;
it("checks identity, aborts on storage errors and removes only the verified account",async()=>{
  const {uid,list,remove,deleteUser,eq}=fixture;
  const input={expected:uid,confirm:"DELETE"};
  expect(await call({...input,expected:"0c2cf284-81c3-4972-978d-a0f2bb568eca"})).toEqual({status:"reauth"});
  expect(list).not.toHaveBeenCalled();
  list.mockResolvedValueOnce({error:true});
  await expect(call(input)).rejects.toThrow();
  expect(deleteUser).not.toHaveBeenCalled();
  expect(eq).not.toHaveBeenCalled();
  list.mockResolvedValueOnce({data:[{name:"lesson.pdf"}]}).mockResolvedValueOnce({data:[]});
  expect(await call(input)).toEqual({status:"deleted"});
  expect(remove).toHaveBeenCalledWith([uid+"/lesson.pdf"]);
  expect(eq).toHaveBeenCalledWith("user_id",uid);
  expect(deleteUser).toHaveBeenCalledWith(uid);
});