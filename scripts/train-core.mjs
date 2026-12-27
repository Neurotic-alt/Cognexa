// Run with bun scripts/train-core.mjs to regenerate the compact client model.
// These are authored/synthetic utterances, never learner data. The numbers are
// removed before training. The model predicts a method, never an answer.
import {features} from "../src/lib/core-features.ts";
import {writeFileSync} from "node:fs";

const groups={
  series:[
    "resistors in series","series combination of ohm resistors","single current path","same current through both resistors",
    "series equivalent resistance","ohm resistors connected end to end","wired one after another","resistors form a chain",
    "same current flows through each resistance","connected in series","single path through resistors","ohm loads wired in series",
    "resistance of a series circuit","equivalent resistance end to end","in series total resistance"
  ],
  parallel:[
    "resistors in parallel","parallel combination of ohm resistors","separate current paths","same voltage across both resistors",
    "parallel equivalent resistance","ohm resistors across the same nodes","wired side by side","resistors form parallel branches",
    "same potential difference across each resistance","connected in parallel","multiple branches between common terminals","ohm loads wired in parallel",
    "resistance of a parallel circuit","equivalent resistance across same terminals","in parallel total resistance"
  ],
  arithmetic:[
    "arithmetic sequence","ap","sum of terms of ap","arithmetic progression","common difference","first term and common difference",
    "arithmetic series sum","sequence with fixed difference","terms increase by a constant difference","sum of arithmetic progression",
    "term of arithmetic progression","ap with first term","ap given a d n","arithmetic term from difference","linear sequence common difference"
  ],
  geometric:[
    "geometric sequence","gp","sum of terms of gp","geometric progression","common ratio","first term and common ratio",
    "geometric series sum","sequence with fixed ratio","terms multiplied by a constant ratio","sum of geometric progression",
    "term of geometric progression","gp with first term","gp given a r n","geometric term from ratio","exponential sequence common ratio"
  ],
  molarity:[
    "molarity of solution","mol of solute in ml solution","molar concentration given moles and volume","moles dissolved in litres",
    "concentration in mol per litre","mol in total volume ml","molarity given mol and litre","solution contains mol in ml",
    "moles of salt final solution volume","molarity of glucose in litres","molarity NaCl mol ml","mol dissolved to make litre",
    "moles per litre concentration","moles per volume molarity","molar concentration in solution"
  ],
  dilution:[
    "dilute a solution","stock solution diluted to ml","dilution concentration after adding water","new concentration after dilution",
    "stock molarity diluted to litres","final molarity upon dilution","initial concentration diluted to total volume","solution is diluted",
    "diluting a stock solution","final concentration diluted ml","ml stock diluted to litre","after dilution concentration",
    "dilute to a total of ml","diluted to final volume","dilution of stock to ml"
  ],
  other:[
    "compare series and parallel circuits","does current flow","voltage drop across one resistor","how much energy","power of a circuit",
    "difference between two numbers","ratio of volumes","sum of series","nth term","resistance of wire",
    "electric current","calculate the mass","density in litres","total resistance","find concentration","explain molality",
    "find speed","quadratic equation","time of flight","total charge","geometric mean","arithmetic mean",
    "parallel lines","ratio test","formula for velocity","series expansion","what is a solution","moles of gas","volume of water"
  ]
};
const labels=Object.keys(groups);
const rows=labels.flatMap((label,i)=>groups[label].map(q=>[features(q),i]));
const weights=new Map();
for(const [words] of rows)for(const w of words)weights.set(w,labels.map(()=>0));
// Deterministic softmax regression with shrinking learning rate and L2 penalty.
for(let epoch=0;epoch<70;epoch++){
  const rate=0.32/(1+epoch/18);
  for(let j=0;j<rows.length;j++){
    const [words,correct]=rows[(j*37+epoch)%rows.length];
    const scores=labels.map((_,i)=>Math.exp(words.reduce((s,w)=>s+weights.get(w)[i],0)));
    const sum=scores.reduce((x,y)=>x+y,0);
    for(const word of words){
      const v=weights.get(word);
      for(let i=0;i<v.length;i++)v[i]+=rate*((i===correct?1:0)-scores[i]/sum-0.004*v[i]);
    }
  }
}
// Integer weights keep the client payload small. The browser only scores tokens.
const model=Object.fromEntries([...weights].map(([word,v])=>[word,v.map(w=>Math.round(w*32))]));
const output="export const labels = "+JSON.stringify(labels)+" as const;\n"+
  "export const weights: Record<string, number[]> = "+JSON.stringify(model)+";\n";
writeFileSync(new URL("../src/lib/core-weights.ts",import.meta.url),output);
console.log(rows.length+" examples, "+weights.size+" features, "+output.length+" bytes");
