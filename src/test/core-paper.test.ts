import {it,expect} from "vitest";
import {solve,reference} from "../lib/core";
import {tryMethod} from "../lib/core-methods";
import {coreMatch} from "../lib/local-study";

// Selected after freezing solver fe32474. Plain-text paraphrases. No Qwen or private cards.
// https://jeeadv.ac.in/past_qps/2025_2_English.pdf
// https://neet.nta.nic.in/document/english-set-e1-neet-qp-2020/
// https://nta.ac.in/Download/Notice/Notice_20201016104324.pdf
const paper:Array<[string,string,string]>=[
  [
    "JEE 2025 P2 Physics 8",
    "A Carnot engine (1000 K hot side, efficiency 0.4) takes 150 J per cycle. All work drives a heat pump with COP 10 and hot side at 300 K. Pick all true: A engine work 60 J, B engine cold side 600 K, C pump cold side 270 K, D pump delivers 540 J to hot side per cycle.",
    "ABC"
  ],
  [
    "JEE 2025 P2 Physics 9",
    "A uniformly rotating conducting solid sphere has mass M, charge Q, radius R and angular speed ω around a diameter. If magnetic moment magnitude divided by angular momentum magnitude is αQ/(2M), determine α.",
    "1.65 to 1.67"
  ],
  [
    "JEE 2025 P2 Physics 10",
    "Ground-state hydrogen at rest absorbs a photon, releasing a 10 eV electron. It binds with a stationary positron of equal mass to form ground-state positronium, emitting another photon. The pair has 5 eV translational kinetic energy. Using the Bohr model with no other losses, find the photon energy difference in eV.",
    "11.7 to 11.9 eV"
  ],
  [
    "NEET 2020 E1 154",
    "What is the RMS current in a 40 μF capacitor on a 50 Hz, 200 V AC supply? Choose 1.7, 2.05, 2.5 or 25.1 A.",
    "2.5 A"
  ],
  [
    "NEET 2020 E1 155",
    "Express the mean free path of gas molecules using molecular diameter d and number density n.",
    "1/(√2 π n d²)"
  ],
  [
    "NEET 2020 E1 156",
    "Which condition gives transistor action? A uniform doping throughout, B equal region sizes, C both junctions forward-biased, D thin base with light doping.",
    "D"
  ]
];
it("reports paper regression responses separately from first-pass results",()=>{
  for(const [id,q,key] of paper){
    const value=solve(q)??(/\d/.test(q)&&/[a-z]{2}/i.test(q)?tryMethod(q)?.text:undefined);
    const category=value?"solver":reference(q)?"reference only":coreMatch(q,[])?"card only":"no answer";
    console.log("PAPER_RESULT",JSON.stringify({id,category,response:value??null,key}));
    expect(q.length).toBeLessThanOrEqual(1500);
  }
});
it("rechecks the six public examples after adding broader methods",()=>{
  const results=paper.map(([,q])=>solve(q)??tryMethod(q)?.text);
  expect(results[0]).toContain("Matching statements: A, B, C.");
  expect(results[1]).toContain("1.666666667");
  expect(results[2]).toContain("11.8 eV");
  expect(results[3]).toContain("2.513274");
  expect(results[4]).toContain("1/(√2 π n d²)");
  expect(results[5]).toContain("Answer: D");
});
it("changes parameter values and shuffles choices",()=>{
  const [engine,spin,atom,ac,,transistor]=paper.map(row=>row[1]);
  expect(tryMethod(engine!.replace("0.4","0.3"))?.text).toContain("45 J of work");
  expect(tryMethod(spin!.replace("conducting solid sphere","thin spherical shell"))?.text).toContain("Answer: 1 ×");
  expect(tryMethod(atom!.replace("5 eV","3 eV"))?.text).toContain("9.8 eV");
  expect(tryMethod(ac!.replace("40 μF","20 μF"))?.text).toContain("1.256637");
  const switched=transistor!.replace("A uniform doping throughout","A thin base with light doping").replace("D thin base with light doping","D thick base");
  expect(solve(switched)).toContain("Answer: A");
  expect(solve(switched.replace("thick base","something else"))).toBeUndefined();
});