import {it,expect} from "vitest";
import {tryMethod} from "../lib/core-methods";
import {solve} from "../lib/core";
import {entries,searchLibrary,reference} from "../lib/core-library";
import {reviewPlan} from "../lib/core-review";
import type {QuizAttempt} from "../lib/data/types";

// Development cases, not a blind exam score. Each prompt is a plain-text adaptation.
// JEE Advanced 2025 P1 https://www.jeeadv.ac.in/documents/p1_solutions_final.pdf
// NEET E1 https://neet.nta.nic.in/document/english-set-e1-neet-qp-2020/
// NTA key https://nta.ac.in/Download/Notice/Notice_20201016104324.pdf
// E1 #148 rounds to 67 cm. Chemistry #11 permits either work sign.
const examples:Array<[string,string,string]>=[
  [
    "JEE Advanced 2025 P1 Physics 8",
    "A 50 kg object is weighed in an elevator. Height y = 8[1 + sin(2πt/T)] m with T = 40π s. For g = 10 m/s² find the maximum variation in apparent weight in N.",
    "2 N"
  ],
  [
    "JEE Advanced 2025 P1 Chemistry 8",
    "Acidic dichromate is reduced to Cr3+. What current produces 1 mol of Cr3+ in 48.25 minutes? F = 96500 C/mol.",
    "100 A"
  ],
  [
    "JEE Advanced 2025 P1 Chemistry 11",
    "What is the expansion work in kJ if 144 g of liquid water is completely electrolysed at constant pressure at 300 K? Assume ideal gases, H=1, O=16, R=8.3 J/mol/K.",
    "-29.88 kJ"
  ],
  [
    "NEET 2020 E1 146",
    "A screw gauge has 50 divisions on its circular scale and least count 0.01 mm. Find the pitch.",
    "0.5 mm"
  ],
  [
    "NEET 2020 E1 148",
    "Two particles of 5 kg and 10 kg are at opposite ends of a 1 m rod of negligible mass. How far is the centre of mass from the 5 kg end in cm?",
    "66.66666667 cm"
  ],
  [
    "NEET 2020 E1 150",
    "Light at normal incidence with flux 20 W/cm² strikes a non-reflecting area of 20 cm² for 1 minute. Find energy received in J.",
    "24000 J"
  ],
  [
    "Circuit power",
    "6 Ω and 3 Ω resistors are in parallel across 12 V. Find total power in W.",
    "72 W"
  ],
  [
    "Mass to molarity",
    "5.85 g of solute of molar mass 58.5 g/mol makes 500 mL of solution. Find molarity.",
    "0.2 M"
  ],
  [
    "Balance point",
    "A massless 120 cm rod has 2 kg and 4 kg at its ends. Find the center of mass from the 4 kg end in cm.",
    "40 cm"
  ],
  [
    "Radiant energy",
    "At normal incidence a black surface of 250 cm² receives 800 W/m² for 2 minutes. Find the energy absorbed.",
    "2400 J"
  ],
  [
    "Electrolysis",
    "During electrolysis of Cu2+ to Cu, what current deposits 0.3 mol in 965 s? F = 96500 C/mol.",
    "60 A"
  ],
  [
    "Apparent weight",
    "A 60 kg mass rides an elevator in SHM with amplitude 0.5 m and period 2π s. What is the peak-to-peak variation in apparent weight?",
    "60 N"
  ]
];
it.each(examples)("solves and checks %s",(_,q,answer)=>{
  expect(solve(q)).toBeUndefined();
  const result=tryMethod(q);
  expect(result?.text.split("\n")[0]).toBe("Answer: "+answer);
  expect(result?.text).toContain("Check passed");
});
it("handles changed units, numbers and negative cases",()=>{
  for(let n=1;n<=100;n++){
    const q="At normal incidence a black surface of "+n+" cm² receives 1000 W/m² for 1 minute. Find energy.";
    expect(tryMethod(q)?.text.split("\n")[0]).toBe("Answer: "+(n*6)+" J");
    const p=n+" Ω and "+n+" Ω in series across "+(2*n)+" V. Find total current.";
    expect(tryMethod(p)?.text.split("\n")[0]).toBe("Answer: 1 A");
  }
  for(const q of ["Flux 3 W/m² on an area of 10 m². Find energy.","Two particles on a rod of mass 5 kg and 3 kg at ends. Centre of mass?",
    "Water of 50 g undergoes partial electrolysis. Find work.","Mixed 8 Ω series and 6 Ω parallel at 12 V, total power?",
    "Current for reduction of 1 mol in 60 s?", "Find the period of a lift with a mass of 10 kg."]){
    expect(tryMethod(q)?.text??"",q).not.toMatch(/^Answer:|Check passed/);
  }
});
it("makes each entry discoverable by its title",()=>{
  expect(entries).toHaveLength(35);
  for(const [title,detail] of entries)expect(reference(title)?.[1],title).toBe(detail);
  expect(searchLibrary("biology osmosis")[0]?.[0]).toBe("Osmosis");
  expect(searchLibrary("center of mass")[0]?.[0]).toBe("Centre of mass");
});
it("personalizes practice from live errors and clears after a perfect retake",()=>{
  const row:QuizAttempt={id:"a",takenAt:"2026-01-01",subjectId:"physics",topicId:"electricity",difficulty:"easy",isDemo:false,correct:1,total:3,reflection:"Misread"};
  expect(reviewPlan([{...row,isDemo:true}],[])).toBeUndefined();
  const plan=reviewPlan([row],[]);
  expect(plan?.search).toMatchObject({subject:"physics",topic:"electricity",count:5});
  expect(plan?.advice).toMatch(/underline/);
  expect(reviewPlan([row,{...row,id:"b",takenAt:"2026-01-02",correct:3}],[])).toBeUndefined();
  expect(reviewPlan([],[{id:"t",takenAt:row.takenAt,subjectName:"Economics",topicName:"Scarcity",difficulty:"medium",correct:0,total:2}])?.search)
    .toMatchObject({customSubject:"Economics",customTopic:"Scarcity"});
});