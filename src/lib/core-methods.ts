import {multiStep} from "./core-multistep";
import {features} from "./core-features";
import {labels,weights} from "./core-weights";

export function predictMethod(input=""){
  if(!input||input.length>1500)return;
  const scores=labels.map(()=>0);
  for(const w of features(input)){
    if(!Object.hasOwn(weights,w))continue;
    weights[w]!.forEach((v,i)=>{scores[i]=scores[i]!+v});
  }
  const best=Math.max(...scores);
  const index=scores.indexOf(best);
  const next=Math.max(...scores.filter((_,i)=>i!==index));
  const label=labels[index];
  if(label==="other"||best<32||best-next<24)return;
  return label;
}

type Result={source:string;text:string};
const need=(hint:string):Result=>({source:"Check your question",text:hint});
const worked=(topic:string,answer:string,steps:string[]):Result=>({
  source:"Core · "+topic,text:"Answer: "+answer+"\n\n"+steps.join("\n")
});
const fmt=(n:number)=>String(Number(n.toPrecision(10)));

function circuit(s:string,parallel:boolean):Result|undefined{
  if(!/(?:resistance|resistors?|\bohms?\b|ω)/.test(s))return;
  const seriesCue=/\bseries\b|end[ -]to[ -]end|single (?:current )?path|one after another|same current|form a chain/.test(s);
  const parallelCue=/\bparallel\b|same (?:two )?(?:nodes|terminals|voltage|potential difference)|common terminals|side by side|separate (?:current )?paths/.test(s);
  if(!/resistance|equivalent|total ohms/.test(s))return;
  const hint=need("For total resistance, give each resistor its own Ω or kΩ value and use one connection type, series or parallel.");
  if(/\b(?:find|calculate|determine|what is) (?:the )?(?:current|voltage|power|potential)\b/.test(s)||seriesCue===parallelCue || parallel!==parallelCue || /\b(?:except|not|mixed|bridge|replaced|removed|shorted|power|battery|switch|identical|each of|additional|difference between)\b/.test(s))return hint;
  const pairs=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(k|kilo)?\s*(?:ω|ohms?\b)/g)];
  if(pairs.length<2 || pairs.length>16||pairs.length!==s.match(/\d+(?:\.\d+)?/g)?.length)return hint;
  const ohms=pairs.map(m=>Number(m[1])*(m[2]?1000:1));
  if(!ohms.every(v=>v>0 && v<=1e12))return hint;
  const sum=ohms.reduce((a,b)=>a+(parallel?1/b:b),0);
  const result=parallel?1/sum:sum;
  if(!Number.isFinite(result)||result<=0)return hint;
  if(parallel && result>=Math.min(...ohms) || !parallel && result<=Math.max(...ohms))return hint;
  return worked(parallel?"Parallel resistors":"Series resistors",fmt(result)+" Ω",[
    parallel?"Each branch has the same voltage. Add the conductances.":"The same current flows through every resistor. Add the resistances.",
    parallel?"1/R = "+ohms.map(v=>"1/"+fmt(v)).join(" + ")+" ≈ "+fmt(sum)+" S":"R = "+ohms.map(fmt).join(" + ")+" Ω",
    parallel?"Check: R is below the smallest branch resistance ("+fmt(Math.min(...ohms))+" Ω).":"Check: R exceeds the largest individual resistance ("+fmt(Math.max(...ohms))+" Ω)."
  ]);
}

function sequence(s:string,geometric:boolean):Result|undefined{
  const ap=/\b(?:ap|arithmetic|common difference|fixed difference)\b/.test(s);
  const gp=/\b(?:gp|geometric|common ratio|fixed ratio)\b/.test(s);
  if(!(ap||gp)||!/\b(?:terms?|sum|nth)\b/.test(s))return;
  const hint=need("Use one AP or GP with integer inputs. Give the first term a, difference d or ratio r and a term number from 1 to 100. Ask for that term or the sum of the first n terms.");
  if(ap===gp || gp!==geometric || /infinite|infinity|last|between|alternate|even|odd|except|excluding|product|square|cube|power|logarithm|inverse|reciprocal|negative terms|positive terms|divisible|\d[.,/]\d/.test(s))return hint;
  const first=s.match(/\b(?:first term|a)\s*(?:is|of|=|:)?\s*([+-]?\d{1,6})\b/);
  const change=s.match(/\b(?:(?:common|fixed) )?(difference|ratio|d|r)\s*(?:is|of|=|:)?\s*([+-]?\d{1,6})\b/);
  const target=s.match(/\b(?:first\s+(\d+) terms|(\d+)(?:th|st|nd|rd) term|n\s*=\s*(\d+))\b/);
  const n=Number(target?.[1]??target?.[2]??target?.[3]);
  const sum=/\bsum\b/.test(s);
  if(/\d\s*[\/*^]|[0-9]\s*[+-]\s*\d|\b(?:a|r|d)\s*=\s*\d+\s*[a-z]\b/.test(s)||!first||!change||!target||n<1||n>100||s.match(/\d+/g)?.length!==3||/\-\s*\d+(?:th|st|nd|rd)|n\s*=\s*-/.test(s))return hint;
  if((change[1]==="r"||change[1]==="ratio")!==geometric || (sum&&target[2]) || (!sum&&target[1]))return hint;
  const a=BigInt(first[1]!),step=BigInt(change[2]!),k=BigInt(n);
  const term=geometric?a*step**(k-1n):a+(k-1n)*step;
  const value=!sum?term:!geometric?k*(a+term)/2n:step===1n?k*a:a*(step**k-1n)/(step-1n);
  let current=a,total=a;
  for(let i=1;i<n;i++){
    current=geometric?current*step:current+step;
    total+=current;
  }
  if((sum?total:current)!==value)return hint;
  const rule=geometric?(sum?(step===1n?"Sₙ = na":"Sₙ = a(rⁿ − 1)/(r − 1)"):"aₙ = a × r^(n−1)"):(sum?"Sₙ = n(a + aₙ)/2":"aₙ = a + (n − 1)d");
  return worked(geometric?"Geometric progression":"Arithmetic progression",String(value),[
    "a = "+a+(geometric?", r = ":", d = ")+step+", n = "+n+".",rule,
    (sum?"Last term = "+term+". ":"")+"Checked by generating the terms in order."
  ]);
}

function chemistry(s:string,dilution:boolean):Result|undefined{
  if(!/\b(?:concentration|molarity|molar concentration)\b/.test(s))return;
  const hint=need(dilution
    ?"Give the stock volume and concentration in M, followed by the final total volume, for example 20 mL of 1 M stock diluted to 100 mL."
    :"Give the amount of solute in mol or mmol and total solution volume in L or mL.");
  const volumes=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(ml|millilitres?|milliliters?|l|litres?|liters?)\b/g)];
  if(/\b(?:find|calculate|determine|what is) (?:the )?(?:volume|moles|amount|mass)\b|molality|mix|evaporat|density|added|adding|mass|percent|solvent|saturat|stock concentration|initial concentration/.test(s))return hint;
  if(volumes.length!==(dilution?2:1))return hint;
  const litres=volumes.map(m=>Number(m[1])/(m[2]!.startsWith("m")?1000:1));
  const volume=litres.at(-1)!;
  const amount=dilution?s.match(/(\d+(?:\.\d+)?)\s*(m|molar)\b/):s.match(/(\d+(?:\.\d+)?)\s*(mmol|mol|moles?|millimoles?)\b/);
  if(!amount||s.match(/\d+(?:\.\d+)?/g)?.length!==volumes.length+1||!litres.every(x=>x>0&&Number.isFinite(x)))return hint;
  if(dilution){
    const end=volumes[1]!.index!;
    const connector=s.slice(volumes[0]!.index!,end);
    if(!/dilut/.test(s)||!/\b(?:to|final|total)\b/.test(connector)||amount.index!>end||volume<=litres[0]!)return hint;
  }else if(/dilut|of (?:pure )?water/.test(s))return hint;
  const quantity=Number(amount[1]);
  const moles=dilution?quantity*litres[0]!:quantity/(/^(?:mmol|millimol)/.test(amount[2]!)?1000:1);
  const answer=moles/volume;
  if(!Number.isFinite(answer)||answer<=0||Math.abs(answer*volume-moles)>moles*1e-10)return hint;
  return worked(dilution?"Dilution":"Molarity",fmt(answer)+" M",[
    dilution?"Conserve the amount of solute. C₁V₁ = C₂V₂.":"Use the total solution volume in litres.",
    (dilution?"n = "+fmt(quantity)+" × "+fmt(litres[0]!)+" = ":"n = ")+fmt(moles)+" mol. V = "+fmt(volume)+" L.",
    "Concentration = "+fmt(moles)+" / "+fmt(volume)+" mol/L."
  ]);
}

// Classification proposes a method. Only the matching validated solver can
// produce a result. Never feed guesses into a calculation or run arbitrary input.
export function tryMethod(input:string):Result|undefined{
  if(input.length>1500||!/\d/.test(input))return;
  const s=input.normalize("NFKC").toLowerCase().replace(/[−–—]/g,"-").replace(/\s+/g," ").trim();
  const combined=multiStep(s);
  if(combined)return combined;
  const method=predictMethod(s);
  if(method==="geometric"||method==="arithmetic")return sequence(s,method==="geometric");
  if(/(?:\d|\s)[-+]\s*\d|^[-+]\d|(?:^|\s)\.\d|\d\s*[\/×*]\s*\d|\d[eE]\d/.test(s))return;
  if(method==="series"||method==="parallel")return circuit(s,method==="parallel");
  if(method==="dilution"||method==="molarity")return chemistry(s,method==="dilution");
  return undefined;
}
