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