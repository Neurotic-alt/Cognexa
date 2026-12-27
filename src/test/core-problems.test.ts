import {describe,expect,it} from "vitest";
import {interpretProblem} from "../lib/core-problems";
import {solve} from "../lib/core";
import {coreMatch} from "../lib/local-study";

// Paraphrased regression prompts from the live study session.
// JEE Advanced 2025 Paper 1, Q10 in each subject, official final key:
// https://www.jeeadv.ac.in/documents/p1_solutions_final.pdf
const original=[
  "How many seven-digit numbers using only 0, 1 and 2 with repetition allowed and no leading zero have exactly two zeros or exactly two ones or both?",
  "Two black plates in vacuum at fixed T1>T2 exchange net flux W0. Insert two identical plates. Only neighbours exchange heat. Find W0/steady flux.",
  "For a van der Waals gas, find the V² to V coefficient ratio in the molar volume cubic. a=6, b=0.060, T=300, P=300, R=0.082 in dm³, atm, mol, K units."
];
const variants=[
  "How many 6-digit numbers formed from 0, 1, 2 and 3 contain exactly two zeros or exactly one three?",
  "Two blackbody plates at fixed temperatures in vacuum have four identical shields inserted between them. Find Ws/W0.",
  "Van der Waals gas: ratio of the coefficient of V to the coefficient of V². a=4, b=0.05, T=250 K, P=100 atm, R=0.08 in dm³, atm, mol, K.",
  "How many 7-digit numbers from the digits 0, 1 and 2 have at least one of the digits 0 and 1 appearing exactly twice?",
  "A van der Waals gas has a=6.0 dm6 atm mol-2, b=0.060 dm3 mol-1 at 300 K and 300 atm. R = 0.082 dm3 atm mol-1 K-1. Find the ratio of the coefficient of Vm2 to the coefficient of Vm."
];

describe("Core word problems",()=>{
  it("routes the three previously missed questions before library search",()=>{
    expect(original.map(q=>interpretProblem(q)?.answer)).toEqual(["762","3","-7.1 mol/dm³"]);
    for(const q of original){
      expect(solve(q)).toContain("Answer: ");
      expect(coreMatch(q,[])).toBeUndefined();
    }
  });
  it("uses the new values, inclusion rules, units and ratio direction",()=>{
    expect(variants.map(q=>interpretProblem(q)?.answer)).toEqual(["1543","1/5","-0.16 dm³/mol","762","-7.1 mol/dm³"]);
    expect(interpretProblem("Two perfect black bodies are plates in vacuum. Three more plates are introduced between them. Find W₀/Ws.")?.answer).toBe("4");
  });
  it("matches exhaustive enumeration for different lengths and digit constraints",()=>{
    for(let n=2;n<=6;n++){
      const numbers=Array.from({length:3**n},(_,i)=>i.toString(3)).filter(s=>s.length===n);
      for(const join of ["or","and"])for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){
        const expected=numbers.filter(s=>{
          const first=s.split("0").length-1===a;
          const second=s.split("2").length-1===b;
          return join==="or"?first||second:first&&second;
        }).length;
        const q="Count "+n+"-digit numbers using 0, 1, 2 with exactly "+a+" zeros "+join+" exactly "+b+" twos";
        expect(interpretProblem(q)?.answer,q).toBe(String(expected));
      }
    }
  });
  it("asks for clarification on conflicting or missing constraints",()=>{
    for(const q of [
      original[0]!.replace("repetition allowed","no repetition"),
      original[0]!.replace("both","both, divisible by 5"),
      original[1]!.replace("two identical plates","two reflective plates"),
      original[1]!.replace("W0/steady flux","the flux"),
      original[2]!.replace("R=0.082","R unknown"),
      original[2]!.replace("T=300","T=300 °C"),
      original[2]!.replace("P=300","P=300 bar")
    ]){
      expect(interpretProblem(q)?.answer).toBeUndefined();
      expect(solve(q)).toContain("Need more detail");
    }
  });
  it("keeps genuinely related material and rejects weak matches",()=>{
    const card={course:"Physics",id:"word",question:"Series circuits",answer:"Same current",streak:0,due:"2026-12-27"};
    expect(coreMatch("series circuits",[card])?.detail).toBe("Same current");
    expect(coreMatch("Where does this unfamiliar phenomenon happen?",[card])).toBeUndefined();
    expect(interpretProblem("Differentiate x^4")).toBeUndefined();
  });
});