// Exact fractions. Limit the input and operations before doing any BigInt work.
type Ratio={n:bigint,d:bigint};
function fraction(n:bigint,d=1n):Ratio{
  if(!d)throw new RangeError("Division by zero is undefined.");
  let a=n<0n?-n:n,b=d<0n?-d:d;
  while(b)[a,b]=[b,a%b];
  return {n:n/a*(d<0n?-1n:1n),d:(d<0n?-d:d)/a};
}
function combine(a:Ratio,op:string,b:Ratio){
  if(op==="*")return fraction(a.n*b.n,a.d*b.d);
  if(op==="/")return fraction(a.n*b.d,a.d*b.n);
  return fraction(a.n*b.d+(op==="+"?1n:-1n)*b.n*a.d,a.d*b.d);
}
function evaluateExpression(s:string):Ratio{
  if(s.length>160||/[^\d\s.+*/()-]/.test(s))throw Error();
  const t=s.match(/\d+(?:\.\d+)?|[^\s]/g)??[];
  let i=0;
  function atom():Ratio{
    const token=t[i++];
    if(token==="-"){const a=atom();return fraction(-a.n,a.d)}
    if(token==="("){
      const a=sum();
      if(t[i++]!==")")throw Error();
      return a;
    }
    if(!token||!/^\d/.test(token))throw Error();
    return fraction(BigInt(token.replace(".","")),10n**BigInt(token.split(".")[1]?.length??0));
  }
  function product(){
    let a=atom();
    while(t[i]==="*"||t[i]==="/")a=combine(a,t[i++]!,atom());
    return a;
  }
  function sum(){
    let a=product();
    while(t[i]==="+"||t[i]==="-")a=combine(a,t[i++]!,product());
    return a;
  }
  const a=sum();
  if(i!==t.length)throw Error();
  return a;
}
function display(a:Ratio){
  return a.d===1n?String(a.n):a.n+"/"+a.d;
}
const normalize=(s:string)=>s.trim().replace(/[×÷−]/g,c=>c==="×"?"*":c==="÷"?"/":"-");
function check(s:string){
  const parts=normalize(s).split("=");
  if(parts.length!==2||s.length>160)return undefined;
  const left=evaluateExpression(parts[0]!),right=evaluateExpression(parts[1]!);
  return {ok:left.n===right.n&&left.d===right.d,expected:display(left)};
}
export function audit(text:string){
  const notes:string[]=[];
  for(const line of text.split("\n").slice(0,40)){
    try{
      const c=check(line);
      if(c)notes.push(c.ok?"Correct equality: "+line:"Mismatch: "+line+" — left side equals "+c.expected);
    }catch{ /* Ignore unsupported notation. */ }
  }
  return notes.length?"Core checked only these arithmetic lines:\n"+notes.join("\n")+"\nOther claims are unverified.":"Unverified answer. Check facts and calculations against your notes.";
}
export function solve(input:string){
  const s=normalize(input).replace(/^(what is|calculate|solve|check|verify)\s+/i,"").replace(/\s*=?\s*\?$/,"").trim();
  if(!s||s.length>160)return undefined;
  try{
    const eq=s.match(/^([+-]?(?:\d+(?:\.\d+)?)?)\s*x\s*([+-])\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)$/i);
    if(eq){
      const a=evaluateExpression(eq[1]==="-"?"-1":eq[1]?.replace(/^\+/,"")||"1");
      const b=evaluateExpression((eq[2]==="-"?"-":"")+eq[3]),c=evaluateExpression(eq[4]!);
      const delta=combine(c,"-",b);
      if(!a.n)return delta.n?"No solution.":"All real values of x work.";
      const x=combine(delta,"/",a);
      const back=combine(combine(a,"*",x),"+",b);
      if(back.n!==c.n||back.d!==c.d)return "Could not confirm the solution.";
      return "Subtract ("+display(b)+") from both sides.\nDivide by "+display(a)+".\nx = "+display(x)+"\nSubstitution check passed. Both sides equal "+display(c)+".";
    }
    if(!/\d/.test(s)||!/[+*/=()-]/.test(s))return undefined;
    const c=check(s);
    if(c)return (c.ok?"Correct.":"Mismatch.")+" The left side equals "+c.expected+".";
    return "Result: "+display(evaluateExpression(s.replace(/=$/,"")));
  }catch(e){return e instanceof RangeError?e.message:undefined}
}

export const formulas=[
  ["Kinetic energy","KE = ½mv². Use mass in kg and speed in m/s for energy in joules at nonrelativistic speeds."],
  ["Newton's second law","F_net = ma for constant mass in an inertial frame. A net force of 1 N accelerates 1 kg by 1 m/s²."],
  ["Ohm's law","V = IR for an ohmic resistor under constant physical conditions. Use volts, amperes and ohms."],
  ["Momentum","p = mv in classical mechanics. Momentum points along velocity and has units kg·m/s."],
  ["Density","ρ = m/V. Divide mass by volume for average density."],
  ["Molarity","M = n/V. Divide moles of solute by litres of solution for mol/L."],
  ["Ideal gas law","PV = nRT. Use absolute pressure and kelvin. For Pa and m³, R ≈ 8.314 J/(mol·K)."],
  ["Quadratic formula","For ax² + bx + c = 0 with a ≠ 0, x = (−b ± √(b² − 4ac))/(2a). A negative discriminant gives no real roots."],
  ["Pythagorean theorem","For a right triangle with hypotenuse c, a² + b² = c²."],
  ["Photosynthesis","Simplified net equation for oxygenic photosynthesis: 6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂. Released oxygen comes from water."]
] as const;
export function reference(q:string){
  const topic=q.toLowerCase().replace(/’/g,"'").trim();
  return formulas.find(([title])=>topic.includes(title.toLowerCase()));
}