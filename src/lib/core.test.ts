import {it,expect} from "vitest";
import {solve,audit,reference} from "./core";
it("solves supported expressions without guessing other answers",()=>{
 expect(solve("3x + 7 = 22")).toContain("x = 5");
 expect(solve("-x - 2 = 7")).toContain("x = -9");
 expect(solve("2 + 2")).toBe("Result: 4");
 expect(solve("5 ÷ 0")).toContain("undefined");
 expect(solve("What is photosynthesis?")).toBeUndefined();
});
it("checks exact arithmetic and distinguishes unsupported claims",()=>{
 expect(solve("What is 2 + 2?")).toBe("Result: 4");
 expect(solve("0.1+0.2=0.3")).toMatch(/^Correct/);
 expect(solve("2*(3+4) = 12")).toContain("Mismatch");
 expect(solve("1/3 + 1/6")).toBe("Result: 1/2");
 expect(solve("2x + 1 = 2")).toContain("x = 1/2");
 expect(solve("1 2+3")).toBeUndefined();
 expect(solve("1+alert(2)")).toBeUndefined();
 expect(audit("2 + 2 = 14\\nOther facts".replace("\\n","\n"))).toContain("equals 4");
 expect(audit("F = ma")).toContain("Unverified");
 expect(reference("Explain Ohm’s law")?.[1]).toContain("V = IR");
});
it("handles powers, roots, calculus and singular systems",()=>{
 expect(solve("-2^2")).toBe("Result: -4");
 expect(solve("(-2)^2")).toBe("Result: 4");
 expect(solve("2^-3")).toBe("Result: 1/8");
 expect(solve("x² + 1 = 0")).toContain("Complex roots");
 expect(solve("x² = 2")).toContain("√(8)/2");
 expect(solve("differentiate 3x^4 - 2x + 5")).toContain("12x^3 − 2");
 expect(solve("integrate x^3 - 6x")).toContain("1/4x^4 − 3x^2 + C");
 expect(solve("integrate 3x^2 + 2x from 0 to 2")).toContain("= 12");
 expect(solve("x+y=2;2x+2y=4")).toContain("Infinitely");
 expect(solve("x+y=2;2x+2y=5")).toBe("No solution.");
 for(const q of ["x^3=0","2^10000","integrate x^99","differentiate sin(x)","x^2+ = 0"])expect(solve(q)).toBeUndefined();
});
it("recovers known solutions in over 3,000 generated questions",()=>{
 const signed=(n:number)=>n<0?String(n):"+"+n;
 for(let x=-20;x<=20;x++)for(let y=-20;y<=20;y++){
   const roots=solve("x^2"+signed(-x-y)+"x"+signed(x*y)+"=0");
   expect(roots).toContain(x===y?"Repeated root x = "+x:"x = "+Math.min(x,y)+" or x = "+Math.max(x,y));
   expect(solve("2x+y="+(2*x+y)+";x-y="+(x-y))).toContain("x = "+x+", y = "+y+"\n");
 }
});
