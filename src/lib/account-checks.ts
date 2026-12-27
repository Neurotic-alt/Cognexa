export function recentLogin(amr:unknown,now:number){
  return Array.isArray(amr) && amr.some(entry=>{
    const age=now/1000-entry?.timestamp;
    return ["password","oauth","otp"].includes(entry?.method) && typeof entry.timestamp==="number" && age>=-30 && age<600;
  });
}

export function ownedFiles(uid:string,files:{name:string}[]){
  return files.map(({name})=>{
    if(!name || name==="." || name===".." || /[\\/]/.test(name))throw new Error("Unexpected file name.");
    return uid+"/"+name;
  });
}

export function canRefresh(start:number,current:number,busy:boolean,failed:boolean){
  return start===current && !busy && !failed;
}
