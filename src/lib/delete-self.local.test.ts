import {createClient} from "@supabase/supabase-js";
import {it,expect,vi} from "vitest";
import {MATERIAL_BUCKET} from "./materials";
import {deleteSelf} from "./delete-self.functions";

const local=vi.hoisted(()=>({token:"",userId:"",amr:[] as unknown[],admin:null as unknown}));
vi.mock("@/integrations/supabase/client.server",()=>({get supabaseAdmin(){return local.admin}}));
vi.mock("@/integrations/supabase/auth-middleware",()=>({requireSupabaseAuth:{}}));
vi.mock("@tanstack/react-start/server",()=>({getRequest:()=>new Request("http://127.0.0.1:54321",{headers:{authorization:"Bearer "+local.token}})}));
vi.mock("@tanstack/react-start",()=>({createServerFn:()=>({middleware:()=>({inputValidator:(parse:(x:unknown)=>unknown)=>({
  handler:(run:(x:unknown)=>unknown)=>(input:unknown)=>run({data:parse(input),context:{userId:local.userId,claims:{amr:local.amr}}})
})})})}));

const adminKey=process.env["LOCAL_TEST_ADMIN"];
const anon=process.env["LOCAL_TEST_ANON"];
it.skipIf(!adminKey || !anon)("deletes one disposable student while preserving the other",async()=>{
  const url="http://127.0.0.1:54321";
  const options={global:{fetch:async(input:RequestInfo|URL,init?:RequestInit)=>{
    const endpoint=new URL(input instanceof Request?input.url:String(input));
    if(endpoint.origin!==url)throw new Error("Only loopback test requests are permitted");
    console.log("Local rehearsal",init?.method,endpoint.pathname.split("/").slice(0,4).join("/"));
    return fetch(input,{...init,signal:AbortSignal.timeout(10000)});
  }},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const admin=createClient(url,adminKey!,options);
  local.admin=admin;
  const bucket=await admin.storage.createBucket(MATERIAL_BUCKET,{public:false});
  if(bucket.error)throw bucket.error;
  async function student(){
    const email=crypto.randomUUID()+"@example.com",password=crypto.randomUUID()+"Az2!";
    const created=await admin.auth.admin.createUser({email,password,email_confirm:true});
    if(created.error)throw created.error;
    const client=createClient(url,anon!,options);
    const login=await client.auth.signInWithPassword({email,password});
    if(login.error)throw login.error;
    const uid=created.data.user.id;
    const rows=await admin.from("student_data").insert(["tasks","ai-report-"+crypto.randomUUID()].map(key=>({user_id:uid,key,data:[]})));
    if(rows.error)throw rows.error;
    const file=await admin.storage.from(MATERIAL_BUCKET).upload(uid+"/sample--notes.txt",new TextEncoder().encode("test"),{contentType:"text/plain"});
    if(file.error)throw file.error;
    return {uid,token:login.data.session.access_token,client,email,password};
  }
  const a=await student(),b=await student();
  local.token=a.token;local.userId=a.uid;
  const verified=await a.client.auth.getClaims(a.token);
  if(verified.error)throw verified.error;
  local.amr=verified.data?.claims.amr??[];
  const run=deleteSelf as unknown as (d:unknown)=>Promise<{status:string}>;
  expect(await run({expected:b.uid,confirm:"DELETE"})).toEqual({status:"reauth"});
  expect(await run({expected:a.uid,confirm:"DELETE"})).toEqual({status:"deleted"});
  for(const [uid,count] of [[a.uid,0],[b.uid,1]] as const){
    const files=await admin.storage.from(MATERIAL_BUCKET).list(uid);
    expect(files.error).toBeNull();
    expect(files.data).toHaveLength(count);
    const rows=await admin.from("student_data").select("key").eq("user_id",uid);
    expect(rows.error).toBeNull();
    expect(rows.data).toHaveLength(count*2);
  }
  expect((await admin.auth.admin.getUserById(a.uid)).data.user).toBeNull();
  expect((await admin.auth.admin.getUserById(b.uid)).data.user?.id).toBe(b.uid);
  expect((await a.client.auth.signInWithPassword({email:a.email,password:a.password})).error).toBeTruthy();
},90000);
