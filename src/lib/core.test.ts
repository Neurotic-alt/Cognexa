import {it,expect} from "vitest";
import {solve} from "./core";
it("solves supported expressions without guessing other answers",()=>{
 expect(solve("3x + 7 = 22")).toContain("x = 5");
 expect(solve("-x - 2 = 7")).toContain("x = -9");
 expect(solve("2 + 2")).toBe("Result: 4");
 expect(solve("5 ÷ 0")).toContain("undefined");
 expect(solve("What is photosynthesis?")).toBeUndefined();
});