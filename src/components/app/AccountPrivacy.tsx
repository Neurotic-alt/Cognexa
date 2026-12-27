import {useState} from "react";
import {useServerFn} from "@tanstack/react-start";
import {deleteSelf} from "@/lib/delete-self.functions";
import {accountGeneration,stopSync,useSyncStatus} from "@/lib/data/cloud-sync";
import {backend} from "@/lib/data/backend";

export function AccountPrivacy({dirty}:{dirty:boolean}){
  const sync=useSyncStatus();
  const remove=useServerFn(deleteSelf);
  const [text,setText]=useState("");
  const [pending,setPending]=useState(false);
  const [note,setNote]=useState("");
  async function confirm(){
    if(sync.state!=="saved" || dirty || pending || text!=="DELETE")return;
    if(!window.confirm("Permanently delete "+(sync.email||"this account")+" and all its exam profiles, saved work, chats and uploads? This cannot be undone."))return;
    setPending(true);
    const generation=accountGeneration();
    try{
      const db=backend();
      const user=(await db?.auth.getUser())?.data.user;
      if(!db || !user || generation!==accountGeneration() || user.email!==sync.email)throw new Error();
      const result=await remove({data:{confirm:"DELETE",expected:user.id}});
      if(generation!==accountGeneration())return;
      if(result.status==="reauth"){
        setNote("Sign out, sign back in and try again within ten minutes.");return;
      }
      stopSync({clearLocal:true});
      try{await db.auth.signOut({scope:"local"});}finally{window.location.replace("/delete-account.html#complete");}
    }catch{
      setNote("Deletion was not confirmed. Some items may already be removed. Check your connection and sign in again before retrying.");
    }finally{setPending(false);setText("");}
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-4 text-sm underline"><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms of use</a><a href="/delete-account.html">Account deletion guide</a></div>
    {sync.state!=="guest" && <details className="rounded-xl border p-4">
      <summary className="cursor-pointer font-medium text-destructive">Delete account</summary>
      <p className="my-3 text-sm">This permanently removes every profile, quiz record, schedule, saved chat, uploaded file and sign-in for {sync.email}. Download your progress first. Close other Cognexa tabs and sign in again within ten minutes of deletion.</p>
      <label className="block text-sm">Type DELETE to continue
        <input className="my-2 block w-full rounded-lg border bg-background p-2" value={text} autoComplete="off" disabled={pending} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}} onChange={e=>setText(e.target.value)}/>
      </label>
      <button type="button" disabled={dirty||pending||sync.state!=="saved"||text!=="DELETE"} className="rounded-lg bg-destructive p-3 text-destructive-foreground disabled:opacity-50" onClick={confirm}>{pending?"Deleting…":"Permanently delete my account"}</button>
      <p role="status" className="mt-2 text-sm">{note || (dirty||sync.state!=="saved"?"Save changes and wait for sync before continuing.":"")}</p>
    </details>}
  </div>;
}
