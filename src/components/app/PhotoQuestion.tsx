import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {preparePhoto} from "@/lib/prepare-photo";

type Reader={setParameters:(options:object)=>Promise<unknown>;recognize:(file:HTMLCanvasElement)=>Promise<{data:{text:string}}>;terminate:()=>Promise<void>};
export function PhotoQuestion({disabled,onText,active}:{disabled:boolean;active:(value:boolean)=>void;onText:(text:string)=>void}){
  const [preview,setPreview]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [draft,setDraft]=useState("");
  const photo=useRef<HTMLImageElement>(null);
  const [start,point]=useState<number[]|null>(null);
  const [box,crop]=useState([0,0,1,1]);
  const [reading,read]=useState(false);
  function reset(){
    point(null);crop([0,0,1,1]);setDraft("");read(false);setNotice("");
  }
  function close(){
    reset();setPreview("");active(false);
  }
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
  async function prepare(file:File){
    const id=++job.current;
    active(true);reset();setBusy(true);setPreview("");setNotice("Preparing photo…");
    try{
      const fileOut=await preparePhoto(file);
      if(job.current===id){setPreview(URL.createObjectURL(fileOut));setNotice("")}
    }catch{if(job.current===id){active(false);setNotice("Could not open the image. Try a smaller JPG.")}}
    finally{if(job.current===id)setBusy(false)}
  }
  async function scan(){
    const img=photo.current;
    if(!img?.naturalWidth)return;
    const [x=0,y=0,w=1,h=1]=box;
    const width=w*img.naturalWidth,height=h*img.naturalHeight;
    const scale=Math.min(2,2000/Math.max(width,height));
    const image=document.createElement("canvas");
    image.width=Math.round(width*scale);image.height=Math.round(height*scale);
    const ctx=image.getContext("2d");
    if(!ctx){setNotice("Try a smaller photo.");return}
    ctx.filter="grayscale(1) contrast(1.3)";
    ctx.drawImage(img,x*img.naturalWidth,y*img.naturalHeight,width,height,0,0,image.width,image.height);
    read(true);
    const id=++job.current;
    setBusy(true);setDraft("");setNotice("Loading text reader…");
    const timeout=setTimeout(()=>{
      if(job.current===id){stop();setNotice("Reading timed out. Check your connection or type the question from the preview.")}
    },90000);
    try{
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
      await worker.setParameters({tessedit_pageseg_mode:"6"});
      const result=await worker.recognize(image);
      if(job.current!==id)return;
      const text=result.data.text.trim();
      setDraft(text);
      setNotice(text?"Check the numbers and units. If the choices look scrambled, delete them and keep only the question.":"No text detected. Crop to one printed question or type it below.");
    }catch(e){
      if(job.current===id)setNotice(e instanceof Error&&/^(Choose|Cannot|Try)/.test(e.message)?e.message:"Couldn’t read the photo. Check your connection, try a cropped JPG or type from the preview.");
    }finally{
      clearTimeout(timeout);
      if(job.current===id){void engine.current?.terminate();engine.current=null;setBusy(false)}
    }
  }
  function select(input:HTMLInputElement){
    const file=input.files?.[0];input.value="";
    if(file)void prepare(file);
  }
  return <div id="photo-question" className="space-y-2 rounded-xl border p-3 scroll-mt-24">
    <strong>Scan a question</strong>
    <p className="text-xs text-muted-foreground">Crop to one printed English question. The reader downloads from jsDelivr on first use. The photo stays on this device.</p>
    <input type="file" className="hidden" aria-label="Photograph a question" accept="image/*" capture="environment" ref={camera} onChange={e=>select(e.currentTarget)}/>
    <input type="file" className="hidden" aria-label="Question image" accept="image/*" ref={gallery} onChange={e=>select(e.currentTarget)}/>
    <div className="flex flex-wrap gap-2">{busy?<Button type="button" variant="outline" onClick={()=>{stop();close()}}>Cancel scan</Button>:<>
      <Button type="button" variant="outline" disabled={disabled} onClick={()=>camera.current?.click()}>Take photo</Button>
      <Button type="button" variant="outline" disabled={disabled} onClick={()=>gallery.current?.click()}>Choose photo</Button>
    </>}</div>
    {preview&&<>
      {!busy&&<p>{start?"Tap the opposite corner.":"Tap two opposite corners around just the question, or read the whole photo."}</p>}
      <div className="relative mx-auto w-fit max-w-full overflow-hidden">
        <img ref={photo} src={preview} className="block max-h-[52vh] max-w-full cursor-crosshair" alt="Question preview" onClick={e=>{
          if(busy)return;
          const r=e.currentTarget.getBoundingClientRect();
          const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
          if(!start){reset();point([x,y]);return}
          const w=Math.abs(start[0]!-x),h=Math.abs(start[1]!-y);
          if(w<0.05||h<0.04){setNotice("Choose a larger area.");return}
          crop([Math.min(start[0]!,x),Math.min(start[1]!,y),w,h]);point(null);setNotice("");
        }}/>
        {start?<span className="absolute size-4 rounded-full bg-primary ring-2 ring-white pointer-events-none" style={{left:start[0]!*100+"%",top:start[1]!*100+"%",transform:"translate(-50%,-50%)"}}/>:
        <div className="absolute pointer-events-none border-2 border-primary" style={{left:box[0]!*100+"%",top:box[1]!*100+"%",width:box[2]!*100+"%",height:box[3]!*100+"%",boxShadow:"0 0 0 2000px #0009"}}/>}
      </div>
      {!busy&&<div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!!start} onClick={()=>void scan()}>Read question</Button>
        <Button type="button" variant="outline" onClick={reset}>Reset crop</Button>
        <Button type="button" variant="outline" onClick={close}>Remove photo</Button>
      </div>}
    </>}
    <p role="status">{notice}</p>
    {preview&&!busy&&reading&&<>
      <textarea aria-label="Scanned question" rows={8} className="w-full rounded-lg border bg-background p-2 text-base" value={draft} onChange={e=>setDraft(e.target.value)}/>
      {draft.length>1500&&<p>Shorten the question to 1,500 characters.</p>}
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={disabled||!draft.trim()||draft.length>1500} onClick={()=>{close();onText(draft.trim())}}>Use question</Button>
</div>
    </>}
  </div>;
}