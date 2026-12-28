import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {preparePhoto} from "@/lib/prepare-photo";

type Reader={recognize:(file:File)=>Promise<{data:{text:string}}>;terminate:()=>Promise<void>};
export function PhotoQuestion({disabled,onText}:{disabled:boolean;onText:(text:string)=>void}){
  const [preview,setPreview]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [draft,setDraft]=useState("");
  const job=useRef(0);
  const engine=useRef<Reader|null>(null);
  const camera=useRef<HTMLInputElement>(null),gallery=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
  useEffect(()=>()=>{job.current++;void engine.current?.terminate()},[]);
  function stop(){
    job.current++;
    void engine.current?.terminate();
    engine.current=null;
    setBusy(false);
    setNotice("");
  }
  async function scan(file:File){
    const id=++job.current;
    setBusy(true);setPreview("");setDraft("");setNotice("Preparing photo…");
    const timeout=setTimeout(()=>{
      if(job.current===id){stop();setNotice("Reading timed out. Check your connection or type the question from the preview.")}
    },90000);
    try{
      const image=await preparePhoto(file);
      if(job.current!==id)return;
      setPreview(URL.createObjectURL(image));setNotice("Loading text reader…");
      const url="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js";
      const lib=await import(/* @vite-ignore */ url);
      if(job.current!==id)return;
      const worker:Reader=await (lib.default??lib).createWorker("eng",1,{
        workerPath:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
        corePath:"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1",
        langPath:"https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int",
        logger:(m:{status:string;progress:number})=>{
          if(job.current===id&&m.status==="recognizing text")setNotice("Reading photo · "+Math.round(100*m.progress)+"%");
        }
      });
      if(job.current!==id){void worker.terminate();return}
      engine.current=worker;
      const result=await worker.recognize(image);
      if(job.current!==id)return;
      const text=result.data.text.trim();
      setDraft(text);
      setNotice(text?"Check the numbers, symbols and line breaks before using the text.":"No text detected. Crop to one printed question or type it below.");
    }catch(e){
      if(job.current===id)setNotice(e instanceof Error&&/^(Choose|Cannot|Try)/.test(e.message)?e.message:"Couldn’t read the photo. Check your connection, try a cropped JPG or type from the preview.");
    }finally{
      clearTimeout(timeout);
      if(job.current===id){void engine.current?.terminate();engine.current=null;setBusy(false)}
    }
  }
  function select(input:HTMLInputElement){
    const file=input.files?.[0];input.value="";
    if(file)void scan(file);
  }
  return <div id="photo-question" className="space-y-2 rounded-xl border p-3 scroll-mt-24">
    <strong>Scan a question</strong>
    <p className="text-xs text-muted-foreground">Crop to one printed English question. The reader downloads from jsDelivr on first use. The photo stays on this device.</p>
    <input type="file" className="hidden" aria-label="Photograph a question" accept="image/*" capture="environment" ref={camera} onChange={e=>select(e.currentTarget)}/>
    <input type="file" className="hidden" aria-label="Question image" accept="image/*" ref={gallery} onChange={e=>select(e.currentTarget)}/>
    <div className="flex flex-wrap gap-2">{busy?<Button type="button" variant="outline" onClick={stop}>Cancel scan</Button>:<>
      <Button type="button" variant="outline" disabled={disabled} onClick={()=>camera.current?.click()}>Take photo</Button>
      <Button type="button" variant="outline" disabled={disabled} onClick={()=>gallery.current?.click()}>Choose photo</Button>
    </>}</div>
    {preview&&<img src={preview} className="max-h-56 w-full object-contain" alt="Question preview"/>}
    <p role="status">{notice}</p>
    {preview&&!busy&&<>
      <textarea aria-label="Scanned question" rows={4} className="w-full rounded-lg border bg-background p-2 text-base" value={draft} onChange={e=>setDraft(e.target.value)}/>
      {draft.length>1500&&<p>Shorten the question to 1,500 characters.</p>}
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={disabled||!draft.trim()||draft.length>1500} onClick={()=>{onText(draft.trim());setPreview("");setDraft("");setNotice("")}}>Use question</Button>
      <Button type="button" variant="outline" onClick={()=>{setPreview("");setDraft("");setNotice("")}}>Remove photo</Button></div>
    </>}
  </div>;
}