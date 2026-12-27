export async function confirmUpload(count:()=>Promise<number|undefined>,undo:()=>Promise<boolean>){
  const n=await count().catch(()=>undefined);
  if(n!==undefined && n>0 && n<=50)return;
  const removed=await undo().catch(()=>false);
  if(!removed)throw new Error("Upload could not be verified. Refresh your library before retrying.");
  throw new Error(n && n>50?"Library full. Remove a file before uploading.":"Storage unavailable. Please retry.");
}
