// Quantities are normalized locally. The check is about the calculation under
// the displayed interpretation. It cannot verify the natural-language reading.
type Worked = {source:string;text:string};
const showNumber=(x:number)=>String(Number(x.toPrecision(10)));
const hint=(text:string):Worked=>({source:"Check your question",text});
const positive=(v:number)=>v>0 && Number.isFinite(v);
function unit(s:string,pattern:RegExp) {
  const matches=[...s.matchAll(pattern)];
  return matches.length===1?matches[0]:undefined;
}
function duration(s:string){
  const m=unit(s,/(\d+(?:\.\d+)?)\s*(seconds?|secs?|s|minutes?|min|hours?|hr|h)\b/g);
  return Number(m?.[1])*(m?.[2]?.startsWith("m")?60:m?.[2]?.startsWith("h")?3600:1);
}
function verified(topic:string,value:number,units:string,steps:string[],check:string,left:number,right:number):Worked{
  if(![value,left,right].every(Number.isFinite)||!value||!left||!right||
     Math.abs(left-right)>1e-8*Math.max(Math.abs(left),Math.abs(right)))
    return hint("The numerical check failed. Recheck the values, signs and units.");
  return {source:"Core · "+topic,text:"Answer: "+showNumber(value)+" "+units+"\n\n"+
    steps.map((step,i)=>(i+1)+". "+step).join("\n")+"\n\nCheck passed · "+check};
}
function mechanics(s:string):Worked|undefined{
  if(/screw gauge|micrometer/.test(s)&&/pitch/.test(s)&&/least count/.test(s)){
    const a=unit(s,/(\d+(?:\.\d+)?)\s*(mm|cm|μm)\b/g);
    const n=Number(s.match(/(\d+)\s*(?:equal )?divisions?\b/)?.[1]);
    const least=Number(a?.[1]);
    if(!a||!positive(least)||!Number.isSafeInteger(n)||n<1||!/(?:find|calculate|determine|what is) (?:the )?pitch|pitch (?:is|of)/.test(s))
      return hint("To find pitch, give the least count with its unit and the number of circular divisions.");
    const pitch=n*least;
    return verified("Screw gauge",pitch,a[2]!,["Each division advances by "+least+" "+a[2]+".","One turn covers "+n+" divisions. Multiply "+n+" × "+least+"."],"Pitch divided by the division count recovers the least count.",pitch/n,least);
  }
  if(/cent(?:re|er) of mass/.test(s)&&/\b(?:rod|particles?|masses)\b/.test(s)){
    const masses=[...s.matchAll(/(\d+(?:\.\d+)?)\s*kg\b/g)].map(m=>Number(m[1]));
    const length=unit(s,/(\d+(?:\.\d+)?)\s*(cm|m)\b/g);
    const origin=Number(s.match(/from (?:the )?(\d+(?:\.\d+)?)\s*kg/)?.[1]);
    const [a,b]=masses;
    if(!a||!b||!length||!positive(origin)||masses[2]!==origin||![a,b].includes(origin)||masses.length!==3||
      (/rod/.test(s)&&!/massless|negligible mass|mass (?:is )?negligible|light rod/.test(s))||
      !/ends|apart|separated/.test(s))return hint("Give two end masses in kg, their separation in m or cm and which kg end to measure from. A rod must have negligible mass.");
    const far=origin===a?b:a;
    const cm=/\bin cm\b|centimet/.test(s)||(!/\bin m\b/.test(s)&&length[2]==="cm");
    const d=Number(length[1])*(length[2]==="cm"?0.01:1)*(cm?100:1);
    const x=d*far/(origin+far);
    return verified("Centre of mass",x,cm?"cm":"m",[
      "Set x = 0 at the "+origin+" kg mass. The "+far+" kg mass is at "+showNumber(d)+(cm?" cm.":" m."),
      "Weight each position by its mass. x = "+far+" × "+showNumber(d)+" / ("+origin+" + "+far+")."
    ],"The moments about the calculated point balance.",origin*x,far*(d-x));
  }
  if(/elevator|\blift\b/.test(s)&&/weight/.test(s)&&/variation|peak.to.peak/.test(s)){
    const m=Number(unit(s,/(\d+(?:\.\d+)?)\s*kg\b/g)?.[1]);
    const period=s.match(/(?:\bt\s*=|period(?: of| is| =)?|period:)\s*(\d+(?:\.\d+)?)\s*(?:\*\s*)?(pi|π)?\s*(?:s|seconds?)\b/);
    const t=Number(period?.[1])*(period?.[2]?Math.PI:1);
    const compact=s.replace(/[\s*]/g,"").replace(/pi/g,"π");
    const a=Number(compact.match(/y=(\d+(?:\.\d+)?)[[(]1[+-](?:sin|cos)\(2πt\/t\)[\])]/)?.[1]??
      (/\bshm\b|simple harmonic/.test(s)?s.match(/amplitude(?: of| is| =)?\s*(\d+(?:\.\d+)?)\s*m\b/)?.[1]:undefined));
    const g=Number(s.match(/\bg\s*=\s*(\d+(?:\.\d+)?)/)?.[1]??9.81);
    const acceleration=a*(2*Math.PI/t)**2;
    if(![a,m,t,g].every(positive)||acceleration>=g||/from (?:the )?(?:mean|normal)|percent/.test(s))
      return hint("For peak-to-peak weight variation give mass in kg, SHM amplitude in m and period in seconds. The mass must stay in contact with the scale.");
    const delta=2*m*acceleration;
    return verified("Apparent weight",delta,"N",[
      "Treat variation as peak to peak. Angular frequency ω = 2π/T ≈ "+showNumber(2*Math.PI/t)+" rad/s.",
      "Peak acceleration Aω² ≈ "+showNumber(acceleration)+" m/s². The scale reads m(g ± Aω²).",
      "Subtract the minimum from the maximum. The gravity terms cancel, leaving 2mAω²."
    ],"Subtracting both scale readings reproduces the variation.",m*(g+acceleration)-m*(g-acceleration),delta);
  }
  return undefined;
}
function energy(s:string):Worked|undefined{
  if(/\benergy\b/.test(s)&&/w\s*\/\s*(cm|m)\^?2/.test(s)){
    const flux=unit(s,/(\d+(?:\.\d+)?)\s*w\s*\/\s*(cm|m)\^?2\b/g);
    const area=unit(s,/(\d+(?:\.\d+)?)\s*(cm|m)\^?2\b/g);
    const seconds=duration(s);
    if(!flux||!area||!positive(seconds)||!/normal (?:incidence|to)|perpendicular|normally/.test(s)||
        /oblique|transmit|reflects|percent|%|degrees|angle of|varying/.test(s)||
        (/absor/.test(s)&&!/black|perfect absorber|non.reflect/.test(s)))
      return hint("Give constant intensity in W/m² or W/cm², area, duration and normal incidence. Specify a perfectly absorbing surface for absorbed energy.");
    const i=Number(flux[1])*(flux[2]==="cm"?10000:1);
    const a=Number(area[1])*(area[2]==="cm"?0.0001:1);
    const joules=i*a*seconds;
    const kj=/\bkj\b/.test(s);
    return verified("Radiant energy",joules/(kj?1000:1),kj?"kJ":"J",[
      "Convert area to "+showNumber(a)+" m² and intensity to "+showNumber(i)+" W/m².",
      "At normal incidence P = IA = "+showNumber(i*a)+" W. Energy = P × "+seconds+" s."
    ],"Dividing energy by exposure time and area recovers the intensity.",joules/seconds/a,i);
  }
  if(/\b(?:current|power)\b/.test(s)&&/\b(?:series|parallel)\b/.test(s)&&/\d\s*v\b/.test(s)&&/(?:ω|ohm)/.test(s)){
    const volts=Number(unit(s,/(\d+(?:\.\d+)?)\s*v\b/g)?.[1]);
    const parts=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(k)?(?:ω|ohms?\b)/g)].map(m=>Number(m[1])*(m[2]?1000:1));
    const parallel=/\bparallel\b/.test(s);
    if(!positive(volts)||parts.length<2||!parts.every(positive)||parallel===/\bseries\b/.test(s)||
      !/total (?:current|power)|supply current/.test(s)||/mixed|internal|bridge|switch|reactance|each|ac supply/.test(s)||
      parts.length+1!==s.match(/\d+(?:\.\d+)?/g)?.length)
      return hint("Ask for total current or total power. Give one DC supply in V and each resistor in Ω, all in series or all in parallel.");
    const sum=parts.reduce((acc,r)=>acc+(parallel?1/r:r),0);
    const r=parallel?1/sum:sum;
    const current=volts/r,power=current*volts;
    const watts=/total power/.test(s);
    const branchPower=parts.reduce((v,x)=>v+(parallel?volts**2/x:current**2*x),0);
    return verified("Circuit power",watts?power:current,watts?"W":"A",[
      (parallel?"Add reciprocal resistances, then invert.":"Add the series resistances.")+" R = "+showNumber(r)+" Ω.",
      "I = V/R = "+showNumber(current)+" A. P = VI = "+showNumber(power)+" W."
    ],"The sum of resistor powers equals the supply power.",branchPower,power);
  }
  return undefined;
}

function chemistry(s:string):Worked|undefined{
  if(/\bmolarity\b|molar concentration/.test(s)&&/molar mass|g\s*\/\s*mol/.test(s)){
    const mass=Number(unit(s,/(\d+(?:\.\d+)?)\s*g\b(?!\s*\/|\s*mol)/g)?.[1]);
    const molar=Number(unit(s,/(\d+(?:\.\d+)?)\s*g\s*\/\s*mol\b/g)?.[1]);
    const volume=unit(s,/(\d+(?:\.\d+)?)\s*(ml|l)\b/g);
    const litres=Number(volume?.[1])*(volume?.[2]==="ml"?0.001:1);
    if(![mass,molar,litres].every(positive)||/of water|solvent|pure water|dilut|percent|%/.test(s))
      return hint("For molarity, give solute mass in g, molar mass in g/mol and final solution volume in L or mL.");
    const n=mass/molar,c=n/litres;
    return verified("Mass to molarity",c,"M",[
      "Convert solute mass to moles. n = "+mass+" / "+molar+" = "+showNumber(n)+" mol.",
      "Use the final volume. c = n / "+showNumber(litres)+" L."
    ],"Concentration × volume × molar mass recovers the solute mass.",c*litres*molar,mass);
  }
  if(/current/.test(s)&&/electrolys|reduced|reduction|dichromate/.test(s)){
    const amount=Number(unit(s,/(\d+(?:\.\d+)?)\s*mol(?:es?)?\b/g)?.[1]);
    const seconds=duration(s);
    const faraday=Number(s.match(/(?:\bf|faraday)\s*=\s*(\d+(?:\.\d+)?)/)?.[1]??96485);
    const cr=/dichromate/.test(s)&&/cr\s*\^?3\+|chromium\(iii\)/.test(s);
    const ion=s.match(/\b(cu|ag|zn|ni)\s*\^?([123]?)\+/);
    const z=cr?3:ion?Number(ion[2]||1):0;
    if(![amount,z,seconds,faraday].every(positive)||/efficiency|%|mixture|mixed|oxidation/.test(s)||
        (cr&&!/mol(?:es?)?\s+(?:of )?(?:cr\s*\^?3\+|chromium\(iii\))/.test(s))||
        (!cr&&!/deposit|metal|to (?:cu|ag|zn|ni)\b/.test(s)))
      return hint("Give product amount in mol, reduction to the metal or acidic dichromate to Cr³⁺, and the time. This method assumes 100% current efficiency.");
    const q=amount*z*faraday,amps=q/seconds;
    return verified("Faraday's law",amps,"A",[
      cr?"Chromium goes from +6 to +3. Each mole of Cr³⁺ produced needs 3 mol of electrons.":"One mole of deposited metal takes "+z+" mol of electrons.",
      "At 100% efficiency Q = nzF = "+amount+" × "+z+" × "+faraday+" = "+showNumber(q)+" C.",
      "Convert time to "+showNumber(seconds)+" s. Current = Q / time."
    ],"I × t divided by zF returns the product amount.",amps*seconds/(z*faraday),amount);
  }
  if(/electrolys|electrolyz/.test(s)&&/water/.test(s)&&/work/.test(s)){
    const mass=Number(unit(s,/(\d+(?:\.\d+)?)\s*g\b/g)?.[1]);
    const temp=Number(unit(s,/(\d+(?:\.\d+)?)\s*k\b/g)?.[1]);
    const r=Number(s.match(/\br\s*=\s*(\d+(?:\.\d+)?)/)?.[1]??8.314);
    if(![mass,temp,r].every(positive)||!/constant pressure|isobaric/.test(s)||!/\bcomplete(?:ly)?\b/.test(s)||
       /steam|vapou?r|atm|%|partial|impure|deg|°|calorie/.test(s))
      return hint("Specify mass of liquid water in g and temperature in K for complete electrolysis at constant pressure. Use R in J/(mol K).");
    const h=Number(s.match(/\bh\s*=\s*(\d+(?:\.\d+)?)/)?.[1]??1);
    const o=Number(s.match(/\bo\s*=\s*(\d+(?:\.\d+)?)/)?.[1]??16);
    const water=mass/(2*h+o),gas=1.5*water;
    const by=/work (?:done )?by (?:the )?(?:gas|system)/.test(s);
    const work=(by?1:-1)*gas*r*temp;
    const kj=/\bkj\b/.test(s);
    return verified("Expansion work",work/(kj?1000:1),kj?"kJ":"J",[
      "2H₂O(l) → 2H₂(g) + O₂(g). "+showNumber(water)+" mol of water produces "+showNumber(gas)+" mol of gas.",
      "Assume ideal gases and negligible liquid volume. PΔV = ΔnRT, using R = "+r+" J/(mol K).",
      by?"Work by the gas is positive.":"Use work on the system, w = −PΔV. Work by the gas has the opposite sign."
    ],"Separate H₂ and O₂ contributions sum to the work magnitude.",water*r*temp+water*r*temp/2,Math.abs(work));
  }
  return undefined;
}
export function multiStep(input:string):Worked|undefined{
  if(input.length>1500||!/\d/.test(input))return;
  const s=input.normalize("NFKC").toLowerCase().replace(/[−–—]/g,"-").replace(/\s+/g," ").trim();
  if(/(?:^|[\s=])-\s*\d|(?:^|[\s=])\.\d|\d\s*[×*]\s*10\^|\d[eE][+-]?\d/.test(s))return;
  return mechanics(s)??energy(s)??chemistry(s);
}
