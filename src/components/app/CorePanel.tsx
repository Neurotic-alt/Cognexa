import {PhotoQuestion} from "./PhotoQuestion";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {solve,audit,reference} from "@/lib/core";
import {coreMatch} from "@/lib/local-study";
import {ReportAI} from "./ReportAI";
import {Button} from "@/components/ui/button";
import type {RecallCard} from "@/lib/data/types";

// Defer code and model loading until someone uses the solver.
// Keep the old calculator available even if a chunk is offline or slow.
const loadMethods=()=>import("@/lib/core-methods").catch(()=>null);

function OfflineHelp(){return <p>Reconnect and reopen Companion to load the study tools.</p>}
const Review=lazy(()=>import("./CoreReview").then(m=>({default:m.CoreReview})).catch(()=>({default:OfflineHelp})));
const Library=lazy(()=>import("./CoreLibrary").then(m=>({default:m.CoreLibrary})).catch(()=>({default:OfflineHelp})));
function Resources(){
  const [review,setReview]=useState(false);
  const [library,setLibrary]=useState(false);
  return <Suspense fallback={<p role="status">Opening study tools…</p>}>
    <details onToggle={e=>setReview(e.currentTarget.open)}>
      <summary className="cursor-pointer font-medium underline">Review my mistakes · ErrorGraph</summary>
      {review&&<Review/>}
    </details>
    <details onToggle={e=>setLibrary(e.currentTarget.open)}>
      <summary className="cursor-pointer font-medium underline">Formula and science library</summary>
      {library&&<Library/>}
    </details>
  </Suspense>;
}


function meetingScan(raw:string){
  const s=raw.toLowerCase().replace(/\s+/g," ");
  if(!/particles? of masses/.test(s)||!/mutual (?:force of )?attra/.test(s)||
     !/point where|where they mee|meeting point/.test(s)||
     /speed|velocity|momentum|external|m\/s|time taken|how long/.test(s))return null;
  // Only extract from the statement, never use numbers from choices.
  const given=s.split("mutual")[0]!.split("masses")[1]??"";
  const masses=given.split(/separat|distance/)[0]!;
  const first=masses.match(/^\s*(\d+(?:\.\d+)?)\s*k\s*[gq9]\b/);
  const second=masses.match(/\band\s+(\d+(?:\.\d+)?)\s*(k\s*[gq9]|g)?\b/);
  const gap=given.match(/distance\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(m\b|metres?\b|meters?\b)?/);
  return [first?.[1]??"",second?.[1]??"",gap?.[1]??""];
}

function MeetingRepair({initial}:{initial:string[]}){
  const [values,update]=useState(initial);
  const [a=0,b=0,d=0]=values.map(Number);
  const x=d*(b/(a+b));
  const ready=[a,b,d,x].every(v=>Number.isFinite(v)&&v>0)&&x<d;
  const fmt=(n:number)=>String(Number(n.toPrecision(8)));
  return <section className="space-y-2 rounded-xl border p-3">
    <strong>Meeting point · Check the scan</strong>
    <p>I couldn’t verify all the units. This estimate assumes both masses are in kg and the distance is in metres. Correct any misread value below.</p>
    <div className="grid gap-2 sm:grid-cols-3">
      {["First mass (kg)","Second mass (kg)","Distance (m)"].map((label,i)=>
        <label key={label} className="min-w-0 text-sm">{label}
          <input type="number" step="any" min="0" inputMode="decimal" value={values[i]??""}
            className="block w-full rounded-lg border bg-background p-2 text-base"
            onChange={e=>update(values.map((v,j)=>j===i?e.target.value:v))}/>
        </label>)}
    </div>
    <div aria-live="polite">{ready?<><strong>With these values, they meet {fmt(x)} m from the {a} kg body.</strong>
      <p>Assuming release from rest with no external force, the centre of mass stays fixed. Its distance from the first mass is {d} × {b} / ({a} + {b}) ≈ {fmt(x)} m.</p></>:<p>Complete the missing or invalid values to calculate automatically.</p>}</div>
  </section>;
}

export function CorePanel({cards}:{cards:RecallCard[]}){
  const context=useRef("");
  const worker=useRef<Worker|null>(null);
  const [state,status]=useState("Off");
  const turn=useRef(0);
  const [checking,setChecking]=useState(false);
  const [scanning,setScanning]=useState(false);
  const [query,writeQuery]=useState("");
  const [repair,setRepair]=useState<string[]|null>(null);
  function setQuery(text:string){writeQuery(text);setRepair(null)}
  const [result,show]=useState({source:"",text:""});
  const busy=checking||state==="Thinking"||state.startsWith("Loading");
  useEffect(()=>()=>{turn.current++;worker.current?.terminate()},[]);
  function stop(message="Off"){
    worker.current?.terminate();
    worker.current=null;
    status(message);
  }
  useEffect(()=>{
    if(!busy||checking)return;
    const timer=setTimeout(()=>stop("Timed out. Try again or use Core without Qwen."),state==="Thinking"?120000:240000);
    return ()=>clearTimeout(timer);
  },[state,busy,checking]);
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
          show({source:"Qwen · Review answer",text:audit(data.text)+"\n\n"+context.current+data.text});
          status("Ready");
        }
      };
      w.postMessage({type:"load"});
    }catch{fail()}
  }
  async function run(input=query){
    setRepair(null);show({source:"",text:""});
    const q=input.trim(),answer=solve(q);
    if(answer)return show({source:answer.startsWith("Need more detail")?"Check your question":answer.includes("\nAnswer: ")?"Core · Worked solution":"Core calculator",text:answer});
    if(/\d/.test(q)&&/[a-z]{2}/i.test(q)){
      const id=++turn.current;
      setChecking(true);
      const methods=await loadMethods();
      if(id!==turn.current)return;
      setChecking(false);
      if(!methods)return show({source:"Extra methods unavailable",text:"Reconnect and retry to load the additional local methods."});
      const result=methods.tryMethod(q);
      const fields=meetingScan(q);
      if(fields&&result?.source!=="Core · Meeting point"){setRepair(fields);return}
      if(result)return show(result);
    }
    const ref=reference(q);
    context.current=ref?"Core reference · "+ref.join("\n")+"\n\n":"";
    if(ref&&state!=="Ready")return show({source:"Core reference · "+ref[0],text:ref[1]});
    const match=coreMatch(q,cards);
    if(state==="Ready"&&worker.current){
      show({source:"",text:""});
      status("Thinking");
      worker.current.postMessage({type:"ask",prompt:"Write arithmetic equalities on separate lines using only numbers and + - * / =. "+q+(ref?"\nReference: "+ref[1]:match?"\nPossible study reference, use only if relevant: "+match.prompt+" "+match.detail:"")});
    }else show(match?{source:"Related material · Unverified · "+match.source,text:match.prompt+"\n"+match.detail}:{source:"I couldn’t solve this question",text:"Try one of the word problem examples, include units and the quantity to find, or enter a single equation. No matching study card was found."});
  }
  return <section className="mb-5 space-y-3 rounded-2xl border bg-card p-4 text-sm">
    <h2 className="text-lg font-semibold">Cognexa Core</h2>
    <p>Check an answer like 2 + 2 = 14, solve 3x + 7 = 22, or search your cards. Core entries stay out of chat history.</p>
    <details onToggle={e=>{if(e.currentTarget.open)void loadMethods()}}><summary className="cursor-pointer font-medium underline">JEE word problems · try an example</summary>
      <p className="my-2 text-muted-foreground">Choose an example and change the values. Core detects the method and shows its working. Include units on each value. For AP and GP use integer inputs and up to 100 terms. Check the assumptions in the working.</p>
      <div className="grid gap-2">{[
        ["AC capacitor","Find the RMS current through a 10 μF capacitor on a 100 V, 50 Hz AC source."],
        ["Heat pump cycle","A Carnot engine with hot side at 800 K and efficiency 0.25 takes 160 J each cycle. All work drives a heat pump with COP 4 and hot side at 320 K. Find work and heat."],
        ["Circuit power","6 Ω and 3 Ω resistors are in parallel across 12 V. Find total power in W."],
        ["Mass to molarity","5.85 g of solute of molar mass 58.5 g/mol makes 500 mL of solution. Find molarity."],
        ["Balance point","A massless 120 cm rod has 2 kg and 4 kg at its ends. Find the center of mass from the 4 kg end in cm."],
        ["Radiant energy","At normal incidence a black surface of 250 cm² receives 800 W/m² for 2 minutes. Find the energy absorbed."],
        ["Electrolysis","During electrolysis of Cu2+ to Cu, what current deposits 0.3 mol in 965 s? F = 96500 C/mol."],
        ["Apparent weight","A 60 kg mass rides an elevator in SHM with amplitude 0.5 m and period 2π s. What is the peak-to-peak variation in apparent weight?"],
        ["Parallel resistors","Find equivalent resistance of 6 Ω and 3 Ω in parallel."],
        ["Series resistors","A 4 ohm resistor and a 9 ohm resistor are connected end to end. Find total resistance."],
        ["Arithmetic progression","Find the 12th term of an AP with first term 3 and common difference 4."],
        ["Geometric progression","Find the sum of the first 8 terms of a GP with a=3 and r=2."],
        ["Molarity","Calculate the molarity of 0.25 mol NaCl in 500 mL of solution."],
        ["Dilution","50 mL of 2 M stock is diluted to 250 mL. Find the final concentration."],
        ["Count digits","How many 5-digit numbers from 0, 1, 2 and 3 contain exactly two zeros and exactly one three?"],
        ["Radiation shields","Two black plates in vacuum have fixed temperatures. Insert three identical shields. Find final flux / initial flux."],
        ["Gas coefficients","For a van der Waals gas, find the ratio of coefficients V² to V. P=100, T=250, a=4, b=0.05, R=0.08 in dm³, atm, mol, K."]
      ].map(([title,example])=><button type="button" key={title} disabled={busy} className="rounded-xl border p-3 text-left hover:bg-muted" onClick={()=>{setQuery(example!);show({source:"",text:""})}}><strong>{title}</strong><span className="block">{example}</span></button>)}</div>
    </details>
    <Resources/>
    <details><summary className="cursor-pointer font-medium underline">Advanced maths · try an example</summary>
      <p className="my-2 text-muted-foreground">Choose an example, edit it, then run Core. Use expanded polynomials with integer coefficients up to degree 12 for calculus. Separate two linear equations with a semicolon. Use ° or rad for angles. Log defaults to base 10. For projectiles, follow the example wording.</p>
      <div className="grid gap-2 sm:grid-cols-2">{[
        ["Quadratic","x^2 - 5x + 6 = 0"],["Simultaneous equations","2x + y = 7; x - y = 2"],
        ["Derivative","differentiate 3x^4 - 2x + 5"],["Definite integral","integrate 3x^2 + 2x from 0 to 2"],
        ["Indefinite integral","integrate x^3 - 6x"],["Integer powers","(2 + 3)^3 / 5"],
        ["Integration by parts","integrate (x^4 + 2x) * sin(x)"],
        ["Chain rule","differentiate ln(3x + 2)"],
        ["Substitution","integrate cos(5x - 1)"],
        ["Trigonometry","sin(pi/6)"],
        ["Logarithms","log_2(1024)"],
        ["Projectile motion","A ball is launched at 20 m/s at 45 degrees. Find the range. Take g = 10 m/s²"]
      ].map(([title,example])=><button type="button" key={title} disabled={busy} className="rounded-xl border p-3 text-left hover:bg-muted" onClick={()=>{setQuery(example!);show({source:"",text:""})}}><strong>{title}</strong><span className="block">{example}</span></button>)}</div>
    </details>
    <PhotoQuestion active={setScanning} disabled={busy} onText={text=>{setQuery(text);show({source:"",text:""});void run(text);requestAnimationFrame(()=>document.getElementById("photo-answer")?.scrollIntoView({block:"center"}))}}/>
    <div hidden={scanning} className="space-y-3">
    <div id="photo-answer">
    {repair&&<MeetingRepair key={query} initial={repair}/>}
    {result.text&&<div aria-live="polite" className="rounded-xl bg-muted p-3 [overflow-wrap:anywhere]"><strong>{result.source}</strong><p className="mt-2 whitespace-pre-wrap">{result.text}</p>
      {result.source.startsWith("Qwen")&&<ReportAI source="Companion" content={result.text}/>}</div>}
    </div>
    <textarea id="core-question" onFocus={()=>{void loadMethods()}} aria-label="Core study prompt" placeholder="Enter an equation or study question" rows={4} className="block w-full rounded-xl border bg-background p-3 text-base" maxLength={1500} value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);show({source:"",text:""})}}/>
    <div className="flex flex-wrap items-center gap-3"><Button disabled={busy||!query.trim()} onClick={()=>void run()}>Run Core</Button>
      <span role="status">{checking?"Loading local methods…":"Qwen · "+state}</span>
      {checking&&<Button variant="outline" onClick={()=>{turn.current++;setChecking(false)}}>Cancel</Button>}
      {worker.current&&!checking&&<Button variant="outline" onClick={()=>stop()}>{busy?"Cancel":"Unload Qwen"}</Button>}
    </div>

    </div>
    <details><summary className="cursor-pointer font-medium underline">Enable Qwen on this device</summary>
      <p className="my-3">Optional Qwen2.5 0.5B download (~490 MB plus runtime) from Hugging Face and jsDelivr. Use Wi-Fi and a device with spare memory. Your browser may cache the files. Answers run locally and can be wrong. Leaving this page unloads the model.</p>
      <p className="mb-3 text-muted-foreground">Low on memory? Leave Qwen off and use Run Core for maths and card search without a model download.</p>
      {!worker.current&&!checking&&!scanning&&<Button variant="outline" onClick={start}>Download and start Qwen</Button>}
    </details>
  </section>
}