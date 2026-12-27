import {useEffect,useRef,useState} from "react";
import {solve} from "@/lib/core";
import {localLookup} from "@/lib/local-study";
import {ReportAI} from "./ReportAI";
import {Button} from "@/components/ui/button";
import type {RecallCard} from "@/lib/data/types";

export function CorePanel({cards}:{cards:RecallCard[]}){
  const worker=useRef<Worker|null>(null);
  const [state,status]=useState("Off");
  const [query,setQuery]=useState("");
  const [result,show]=useState({source:"",text:""});
  const busy=state==="Thinking"||state.startsWith("Loading");
  useEffect(()=>()=>worker.current?.terminate(),[]);
  function stop(message="Off"){
    worker.current?.terminate();
    worker.current=null;
    status(message);
  }
  useEffect(()=>{
    if(!busy)return;
    const timer=setTimeout(()=>stop("Timed out. Try again or use Core without Qwen."),state==="Thinking"?120000:240000);
    return ()=>clearTimeout(timer);
  },[state,busy]);
  function start(){
    const fail=()=>stop("Unavailable here. Core still works.");
    try{
      const w=new Worker("/cognexa-core.js",{type:"module"});
      worker.current=w;
      status("Loading…");
      w.onerror=fail;
      w.onmessage=({data})=>{
        if(worker.current!==w)return;
        if(data.type==="progress")status("Loading "+data.percent+"%");
        if(data.type==="error")fail();
        if(data.type==="ready")status("Ready");
        if(data.type==="answer"){
          show({source:"Qwen · Check this answer against your notes",text:data.text});
          status("Ready");
        }
      };
      w.postMessage({type:"load"});
    }catch{fail()}
  }
  function run(){
    const q=query.trim(),answer=solve(q);
    if(answer)return show({source:"Core calculator",text:answer});
    const match=localLookup(q,cards)[0];
    if(state==="Ready"&&worker.current){
      show({source:"",text:""});
      status("Thinking");
      worker.current.postMessage({type:"ask",prompt:q+(match?"\nPossible study reference, use only if relevant: "+match.prompt+" "+match.detail:"")});
    }else show(match?{source:"Related material · "+match.source,text:match.prompt+"\n"+match.detail}:{source:"No library match",text:"Try a topic from your cards, a calculation like 12 × 8, or enable Qwen for open questions."});
  }
  return <section className="mb-5 space-y-3 rounded-2xl border bg-card p-4 text-sm">
    <h2 className="text-lg font-semibold">Cognexa Core</h2>
    <p>Calculate, solve equations like 3x + 7 = 22, or find related study cards. Core entries stay out of chat history.</p>
    <textarea aria-label="Core study prompt" placeholder="Enter an equation or study question" className="block w-full rounded-xl border bg-background p-3 text-base" maxLength={1500} value={query} disabled={busy} onChange={e=>setQuery(e.target.value)}/>
    <div className="flex flex-wrap items-center gap-3"><Button disabled={busy||!query.trim()} onClick={run}>Run Core</Button>
      <span role="status">Qwen · {state}</span>
      {worker.current&&<Button variant="outline" onClick={()=>stop()}>{busy?"Cancel":"Unload Qwen"}</Button>}
    </div>
    {result.text&&<div aria-live="polite" className="rounded-xl bg-muted p-3 [overflow-wrap:anywhere]"><strong>{result.source}</strong><p className="mt-2 whitespace-pre-wrap">{result.text}</p>
      {result.source.startsWith("Qwen")&&<ReportAI source="Companion" content={result.text}/>}</div>}
    <details><summary className="cursor-pointer font-medium underline">Enable Qwen on this device</summary>
      <p className="my-3">Optional Qwen2.5 0.5B download (~490 MB plus runtime) from Hugging Face and jsDelivr. Use Wi-Fi and a device with spare memory. Your browser may cache the files. Answers run locally and can be wrong. Leaving this page unloads the model.</p>
      <p className="mb-3 text-muted-foreground">Low on memory? Leave Qwen off and use Run Core for maths and card search without a model download.</p>
      {!worker.current&&<Button variant="outline" onClick={start}>Download and start Qwen</Button>}
    </details>
  </section>
}