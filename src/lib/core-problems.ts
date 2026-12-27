// Small, bounded interpreters for word problems. Only quantities in the
// question enter the calculations. Unknown or conflicting inputs get a hint.
export type Interpretation = {
  topic: string;
  work: string;
  answer?: string;
};

const numbers = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];
const numerals = (s: string) => s.replace(/\b(?:zero(?:es)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)s?\b/g, word => {
  const value = numbers.indexOf(word.replace(/^zeroes$/, "zero").replace(/s$/, ""));
  return value < 0 ? word : String(value);
});

function choose(n: number, k: number) {
  if (k < 0 || k > n) return 0n;
  let c = 1n;
  for (let i=1; i<=k; i++) c = c * BigInt(n-i+1) / BigInt(i);
  return c;
}

type Rule = { digit: number; count: number };

// Place each constrained digit, then fill the other slots freely.
// Subtract strings beginning with zero by fixing that position separately.
function ways(n: number, alphabet: number[], rules: Rule[]) {
  function place(slots: number, fixedZero: boolean) {
    let total = 1n;
    for (const {digit, count} of rules) {
      const k = count - Number(fixedZero && digit===0);
      if (k<0 || k>slots) return 0n;
      total *= choose(slots, k);
      slots -= k;
    }
    return total * BigInt(alphabet.length-rules.length) ** BigInt(slots);
  }
  return place(n, false) - (alphabet.includes(0) ? place(n-1,true) : 0n);
}

// Independent positional check. Combine all untracked digits into one transition.
function positional(n: number, alphabet: number[], a: Rule, b: Rule | undefined, both: boolean) {
  const width=n+1;
  let dp = Array<bigint>(width*width).fill(0n);
  dp[0]=1n;
  for(let pos=0; pos<n; pos++){
    const next=Array<bigint>(dp.length).fill(0n);
    const digits=pos ? alphabet : alphabet.filter(d=>d!==0);
    const da=Number(digits.includes(a.digit));
    const db=Number(!!b && digits.includes(b.digit));
    const other=BigInt(digits.length-da-db);
    dp.forEach((count,i)=>{
      if(!count)return;
      if(da)next[i+width]=next[i+width]!+count;
      if(db)next[i+1]=next[i+1]!+count;
      next[i]=next[i]!+other*count;
    });
    dp=next;
  }
  return dp.reduce((sum,ways,i)=>{
    const x=Math.floor(i/width)===a.count, y=!!b && i%width===b.count;
    return (both ? x && y : x || y) ? sum+ways : sum;
  },0n);
}

function digitProblem(raw: string): Interpretation | undefined {
  const s=numerals(raw).replace(/\btwice\b/g,"exactly 2 times").replace(/\bonce\b/g,"exactly 1 times")
    .replace(/\bthrice\b/g,"exactly 3 times").replace(/exactly exactly/g,"exactly");
  const len=s.match(/\b(\d+)[ -]digit numbers?\b/);
  if(!len || !/\b(how many|count|number of|find the total)\b/.test(s))return;
  const topic="Digit counting";
  const hint={topic,work:"Give the length, the allowed digits and one or two exact counts. Connect two counts with “and” or “or”. I assume repetition is allowed and the first digit cannot be zero."};
  if(/\b(?:odd|even|divisible|multiple|sum|product|consecutive|adjacent|distinct|unique|different|without|never|neither|probability|prime|greater|less|ends?|starts?|exclusive|but not|at most|at least (?!1 of)|no repetition|not allowed|exactly 1 of|not both|except|either[^.]{0,70}but|no repeated|cannot be repeated|may not repeat|repetition is not|leading (?:0|zeros?) (?:is |are )?allowed|(?:can|may) repeat only|cannot repeat|must not repeat|no repeats|not repeated)\b/.test(s))return hint;
  const n=Number(len[1]);
  if(n<1||n>24)return {...hint,work:"Choose a length between 1 and 24 digits."};
  const list=s.match(/\b(?:using|from|over|with|digits?|set|alphabet)\s*(?:only |the |digits? |set |of ){0,5}[:{[( ]*(\d(?:\s*(?:,\s*(?:and\s+)?|and\s+|or\s+)\d\b)+)/);
  if(!list)return hint;
  const alphabet=[...new Set(list[1]!.match(/\d/g)!.map(Number))];
  const tail=s.slice(s.indexOf(list[0])+list[0].length);
  if(/\b(?:not exactly|is not|at least [2-9]|less than|no more|[0-9] or more|[0-9] or fewer|restricted)\b/.test(tail))return hint;
  const rules:Rule[]=[];
  const paired=tail.match(/at least 1 of (?:the )?(?:digits? )?(\d) (?:and|or) (\d) (?:appears?|appearing|occurs?|occurring|is used) exactly (\d+)/);
  let both=false;
  if(paired){
    for(const d of [paired[1],paired[2]]) rules.push({digit:Number(d),count:Number(paired[3])});
  }else{
    const matches=[...tail.matchAll(/\bexactly (\d+) (?:copies of (?:digit )?)?(\d)(?:'s|s)?\b|\b(?:digit )?(\d) (?:appears?|appearing|occurs?|occurring|is used) exactly (\d+) times?\b/g)];
    for(const m of matches)rules.push({digit:Number(m[2]??m[3]),count:Number(m[1]??m[4])});
    if(matches.length===2){
      const link=tail.slice(matches[0]!.index!+matches[0]![0].length,matches[1]!.index!);
      if(!/\b(and|or)\b/.test(link))return hint;
      both=!/\bor\b/.test(link);
    }
  }
  const [a,b]=rules;
  if(!a || /\b(?:more|fewer|minimum|maximum|no other|also|no two|not adjacent|equally)\b/.test(tail) || rules.length>2 || a.digit===b?.digit || rules.some(r=>!alphabet.includes(r.digit)||r.count>n)
    || (tail.match(/\bexactly\b/g)?.length??0)!==(paired?1:rules.length))return hint;
  const first=ways(n,alphabet,[a]),second=b?ways(n,alphabet,[b]):0n;
  const overlap=b?ways(n,alphabet,rules):0n;
  const total=both?overlap:first+second-overlap;
  if(total!==positional(n,alphabet,a,b,both))return hint;
  const steps=[
    n+" digits from {"+alphabet.join(", ")+"}. Repetition allowed, leading zero excluded.",
    "Choose positions for each specified digit, fill the rest from the remaining digits, then remove strings starting with zero.",
    "Digit "+a.digit+" exactly "+a.count+" times → "+first+".",
  ];
  if(b){
    steps.push("Digit "+b.digit+" exactly "+b.count+" times → "+second+". Both conditions → "+overlap+".");
    if(!both)steps.push("Count the overlap once: "+first+" + "+second+" − "+overlap+" = "+total+".");
  }
  steps.push("Checked by counting valid prefixes one position at a time.");
  return {topic,answer:String(total),work:steps.join("\n")};
}

function radiation(raw:string):Interpretation|undefined{
  if(!/\b(?:black[ -]?(?:body|bodies|plates?)|perfect radiators?)\b/.test(raw)||!/\b(?:plates?|shields?|sheets?)\b/.test(raw))return;
  const topic="Radiative heat transfer";
  const hint={topic,work:"Specify the number of identical black shields between two fixed-temperature black plates in vacuum. Ask for initial/final flux or final/initial flux."};
  const s=numerals(raw).replace(/w[ _]?0/g,"w0").replace(/w[ _]?s\b/g,"ws");
  if(/emissivit|reflective|grey|gray|conduction|convection|non[- ]?identical|not identical|non[- ]?black|perforated|transparent|unequal area|unequal size/.test(s))return hint;
  const added=s.match(/\b(?:insert|introduce|place|add|put)(?:d|ed|ing)? (?:another |an? )?(\d+) (?:(?:more|additional|identical|thin|black|blackbody|parallel|radiation|radiative|intermediate) )*(?:plates?|sheets?|shields?)\b/);
  const passive=s.match(/\b(\d+) (?:(?:more|additional|intermediate|identical|thin|black|blackbody|radiation|radiative) )*(?:shields?|(?:more|additional|intermediate) (?:plates?|sheets?))\b/);
  const between=s.match(/\b(\d+) (?:identical |black |thin )*(?:plates?|sheets?) (?:are |is )?(?:inserted|introduced|placed|added) between\b/);
  const count=added?.[1]??passive?.[1]??between?.[1];
  if([added,passive,between].some(m=>m && m[1]!==count))return hint;
  const ratio=s.replace(/\s*\/\s*/g,"/").replace(/\s+(?:to|divided by)\s+/g,"/")
    .replace(/\b(?:original|initial|before|old|w0)\b(?: (?:net |radiative |heat )?(?:flux|power|transfer|rate))?/g,"initial")
    .replace(/\b(?:steady(?:[ -]state)?|final|new|after|ws)\b(?: (?:net |radiative |heat )?(?:flux|power|transfer|rate))?/g,"final");
  const forward=ratio.includes("initial/final"), reverse=ratio.includes("final/initial");
  if(/(?:-\d+|\d+\.\d+) (?:identical |more |additional )?(?:plates?|shields?)/.test(s)||/\b(?:remove|removed|removing)\b/.test(s))return hint;
  if(count===undefined||forward===reverse||Number(count)>10000||!/\bvacuum\b/.test(s))return hint;
  const gaps=Number(count)+1;
  return {topic,answer:forward||gaps===1?String(gaps):"1/"+gaps,work:[
    "Assume fixed, unequal end temperatures, large parallel black surfaces and exchange only between neighbours.",
    "For one gap the net flux is σ(T₁⁴ − T₂⁴). Adding "+count+" shields creates "+gaps+" gaps.",
    "At steady state the same flux crosses every gap. Adding their fourth-power temperature drops cancels the internal temperatures.",
    gaps+" × final flux = initial flux. Requested ratio: "+(forward?"initial / final.":"final / initial."),
  ].join("\n")};
}

function gas(raw:string):Interpretation|undefined{
  if(!/\b(?:van der waals|vdw)\b/.test(raw)||!/\bcoefficients?\b/.test(raw))return;
  const topic="Van der Waals coefficients";
  const hint={topic,work:"Give a, b, P, T in kelvin and R in one consistent unit system. Specify the order of the coefficient ratio, for example V² to V."};
  const s=raw.replace(/v_?m\b/g,"v").replace(/v_?m(?=2)/g,"v")
    .replace(/\bv\s*\^?\s*2\b/g,"squareterm").replace(/\bv\b/g,"linearterm")
    .replace(/\b(?:coefficients?|terms?)\s*(?:of|for)?/g," ").replace(/\s+/g," ");
  const order=s.match(/\b(squareterm|linearterm) (?:to|divided by|over|and) (?:the )?(squareterm|linearterm)\b/)
    ??s.match(/\b(squareterm|linearterm)\s*[:/]\s*(squareterm|linearterm)\b/);
  if(new Set(raw.match(/\b(?:atm|bar|pa|kpa)\b/g)??[]).size>1)return hint;
  if(!/\bratio\b|\bto\b|squareterm\s*[:/]|linearterm\s*[:/]/.test(s))return hint;
  if(!order||order[1]===order[2]||/\b(?:celsius|fahrenheit|bar and atm)\b|°[cf]|[×*]\s*10|\be[+-]?\d+|inverse|reciprocal/.test(s))return hint;
  const values=new Map<string,number>();
  for(const m of raw.matchAll(/\b([abptr])\s*(?:=|is|:)\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\b/g)){
    if(values.has(m[1]!))return hint;
    values.set(m[1]!,Number(m[2]));
  }
  const a=values.get("a"),b=values.get("b"),r=values.get("r");
  const t=values.get("t")??Number(raw.match(/(?:\bat | and |, )(\d+(?:\.\d+)?)\s*k\b/)?.[1]);
  const p=values.get("p")??Number(raw.match(/(?:\bat | and |, )(\d+(?:\.\d+)?)\s*(?:atm|bar|pa)\b/)?.[1]);
  if(!a||!b||!r||![a,b,p,t,r].every(v=>Number.isFinite(v)&&v>0))return hint;
  const square=-(p*b+r*t);
  const forward=order[1]==="squareterm";
  const result=forward?square/a:a/square;
  if(!Number.isFinite(result)||result===0)return hint;
  const units=/\bdm3\b|\blitre|\bliter/.test(raw)?(forward?" mol/dm³":" dm³/mol"):"";
  const fmt=(v:number)=>String(Number(v.toPrecision(12)));
  return {topic,answer:fmt(result)+units,work:[
    "Using a = "+a+", b = "+b+", P = "+p+", T = "+t+" K and R = "+r+" in consistent units.",
    "Multiply (P + a/V²)(V − b) = RT by V² and collect terms.",
    "PV³ − (Pb + RT)V² + aV − ab = 0.",
    "V² coefficient = −("+p+" × "+b+" + "+r+" × "+t+") = "+fmt(square)+". V coefficient = "+a+".",
    "Requested order: "+(forward?fmt(square)+" / "+a:a+" / ("+fmt(square)+")")+".",
  ].join("\n")};
}

export function interpretProblem(input:string):Interpretation|undefined{
  if(!input.trim()||input.length>1500)return;
  const raw=input.normalize("NFKC").toLowerCase().replace(/[−–—]/g,"-").replace(/\s+/g," ").trim();
  return digitProblem(raw)??radiation(raw)??gas(raw);
}
