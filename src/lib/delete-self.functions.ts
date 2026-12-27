import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireSupabaseAuth} from "@/integrations/supabase/auth-middleware";
import {MATERIAL_BUCKET} from "./materials";
import {recentLogin,ownedFiles} from "./account-checks";

export const deleteSelf=createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator((value:unknown)=>z.object({confirm:z.literal("DELETE"),expected:z.string().uuid()}).strict().parse(value))
  .handler(async({context,data})=>{
    const uid=context.userId;
    if(uid!==data.expected || !recentLogin(context.claims["amr"],Date.now())) return {status:"reauth" as const};
    const {supabaseAdmin:admin}=await import("@/integrations/supabase/client.server");
    const {getRequest}=await import("@tanstack/react-start/server");
    const jwt=getRequest().headers.get("authorization")?.replace(/^Bearer /i,"");
    if(!jwt)return {status:"reauth" as const};
    const verified=await admin.auth.getUser(jwt);
    if(verified.error || verified.data.user?.id!==uid)return {status:"reauth" as const};
    const owner=await admin.auth.admin.getUserById(uid);
    if(owner.error || owner.data.user?.id!==uid)throw new Error("Could not verify account.");
    const bucket=admin.storage.from(MATERIAL_BUCKET);
    const files=await bucket.list(uid,{limit:1000});
    if(files.error || !files.data || files.data.length===1000)throw new Error("Unable to verify files.");
    const paths=ownedFiles(uid,files.data);
    if(paths.length){
      const removed=await bucket.remove(paths);
      if(removed.error)throw new Error("Unable to remove all files.");
    }
    const check=await bucket.list(uid,{limit:1});
    if(check.error || !check.data || check.data.length) throw new Error("Check files and retry.");
    const rows=await admin.from("student_data").delete().eq("user_id",uid);
    if(rows.error) throw new Error("Unable to remove study data.");
    const account=await admin.auth.admin.deleteUser(uid);
    if(account.error)throw new Error("Account deletion incomplete.");
    return {status:"deleted" as const};
  });
