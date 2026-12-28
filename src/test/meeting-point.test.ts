import {it,expect} from "vitest";
import {tryMethod} from "../lib/core-methods";
it("locates a stationary centre of mass and ignores options",()=>{
 const q="Two particles of masses 4 kg and 6 kg are separated by a distance of 20 m and are moving towards each other under mutual force of attraction, the position of the point where they meet is";
 expect(tryMethod(q+" 1) 12 m from 4 kg body 2) 12 m from 6 kg body")?.text).toContain("12 m from the 4 kg body");
 expect(tryMethod(q.replace("4 kg","4 k g").replace("6 kg","6 kq").replace("20 m","2O m"))?.text).toContain("12 m from the 4 kg body");
 const choices="\n112m from 4 kg body Ey\n} 12m from 6 kg body |\n38 ay\n) 8 m from 4 kg body +4\nN10 m fram 4 + EEE";
 expect(tryMethod(q+choices)?.text).toContain("12 m from the 4 kg body");
 expect(tryMethod(q.replace("attraction","attractlon").replace("20 m","35 m")+choices)?.text).toContain("21 m from the 4 kg body");
 expect(tryMethod(choices)?.text??"").not.toMatch(/^Answer/);
 expect(tryMethod(q.replace("20 m","30 m"))?.text).toContain("18 m from the 4 kg body");
 expect(tryMethod(q+" with initial speed 2 m/s")?.text).not.toMatch(/^Answer/);
});