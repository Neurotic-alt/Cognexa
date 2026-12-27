import {expect,it} from "vitest";
import {tryMethod,predictMethod} from "../lib/core-methods";
import {solve,reference} from "../lib/core";
import {coreMatch} from "../lib/local-study";

const heldOut: Array<[string,string]> = [
  [
    "For 5 ohms and 20 ohms on separate current paths, find total resistance.",
    "4 Ω"
  ],
  [
    "What is the equivalent resistance for 2 kΩ and 500 Ω joined in series?",
    "2500 Ω"
  ],
  [
    "An AP has a=7, d=-2. Give its 11th term.",
    "-13"
  ],
  [
    "A GP has a=6 and r=1. Find the sum of its first 20 terms.",
    "120"
  ],
  [
    "A 1.6 L solution contains 0.8 moles of salt. What is the molar concentration?",
    "0.5 M"
  ],
  [
    "Find concentration when 200 mL of 0.6 M solution is diluted to 1.2 L.",
    "0.1 M"
  ],
  [
    "A 6 Ω and 12 Ω resistor are wired across the same two nodes. What is the equivalent resistance?",
    "4 Ω"
  ],
  [
    "Find the sum of the first 30 terms of an arithmetic progression with a = 4 and d = 3.",
    "1425"
  ],
  [
    "Find the 5th term of a geometric sequence with first term 2 and common ratio -3.",
    "162"
  ],
  [
    "Find molar concentration of 250 mmol of solute in 2 L of solution.",
    "0.125 M"
  ],
  [
    "Stock solution of 1.5 M, 30 mL diluted to 90 mL. Calculate the molarity.",
    "0.5 M"
  ],
  [
    "Equivalent resistance of 10 Ω, 15 Ω and 5 Ω in a single current path?",
    "30 Ω"
  ]
];
const rejected = [
  "A 4 Ω resistor in series with 3 Ω and 6 Ω in parallel. Find equivalent resistance.",
  "Find the sum of the first 100000 AP terms, a=2 d=4.",
  "Resistance in parallel of 5 Ω and 0 Ω",
  "Find resistance for 2 Ω and 6 Ω",
  "Find molarity of 5 mol NaCl in 0 L of solution",
  "Find final concentration if 50 mL water is added to 100 mL 1 M stock solution.",
  "A 2.5 M solution of 30 mL diluted to 15 mL. Find concentration.",
  "What is the voltage when two 8 ohm resistors are wired in series?",
  "What is molarity?",
  "4 ohms and 6 ohms are parallel. Find the current through one resistance.",
  "Given GP a=2 and r=2, what is the 4th term squared?",
  "How many moles of solute do I need if the molarity is 4 M and volume is 4 L?"
];

it.each(heldOut)("routes and solves %s",(q,answer)=>{
  expect(solve(q)).toBeUndefined();
  expect(tryMethod(q)?.text.split("\n")[0]).toBe("Answer: "+answer);
});
it.each(rejected)("does not assert an answer for %s",q=>{
  expect(tryMethod(q)?.text??"").not.toContain("Answer: ");
});
it("abstains for unknown words and excessively long input",()=>{
  expect(predictMethod("random 36 xy zz")).toBeUndefined();
  expect(predictMethod("constructor prototype")).toBeUndefined();
  expect(tryMethod("series 4 ohms ".repeat(200))).toBeUndefined();
});
it("cross-checks 800 input variants with direct sums and independent formulas",()=>{
  for(let i=1;i<=200;i++){
    const n=i%12+1;
    const expected=Array.from({length:n},(_,j)=>i+j*3).reduce((a,b)=>a+b,0);
    const examples=[
      ["Find the sum of the first "+n+" terms of AP with a="+i+" and d=3",expected],
      ["Find equivalent resistance of "+i+" Ω and "+(i+1)+" Ω in parallel.",i*(i+1)/(2*i+1)],
      ["Calculate molarity from "+i+" mmol in 400 mL solution.",i/400],
      [i+" mL of 2 M stock diluted to 500 mL. Find final concentration.",i/250]
    ] as const;
    for(const [q,answer] of examples){
      const actual=parseFloat(tryMethod(q)?.text.split("Answer: ")[1]??"");
      expect(actual,q).toBeCloseTo(answer,6);
    }
  }
});
it("compares the same prompts on the old lookup path and the new local path",()=>{
  const measure=(routed:boolean)=>{
    const t=performance.now();
    let answers=0;
    for(let i=0;i<100;i++)for(const [q] of heldOut){
      if(solve(q)||(routed&&tryMethod(q))){answers++;continue}
      if(!reference(q))coreMatch(q,[]);
    }
    return {ms:Math.round(performance.now()-t),answers};
  };
  const original=measure(false),current=measure(true);
  console.log("Core 1200 prompts, warm modules, empty cards",JSON.stringify({original,current}));
  expect(current.answers).toBe(1200);
});
