import {interpretProblem} from "./core-problems";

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
  if(s.length>160||/[^\d\s.+*/^()-]/.test(s))throw Error();
  const t=s.match(/\d+(?:\.\d+)?|[^\s]/g)??[];
  let i=0;
  function atom():Ratio{
    if(t[i]==="-"){i++;const a=atom();return fraction(-a.n,a.d)}
    const base=primary();
    if(t[i]!=="^")return base;
    i++;
    const negative=t[i]==="-";
    if(negative)i++;
    const token=t[i++];
    if(!token||!/^\d+$/.test(token)||Number(token)>100)throw Error();
    const exp=BigInt(token);
    if(!base.n&&!exp)throw new RangeError("0^0 is indeterminate here.");
    if((String(base.n).length+String(base.d).length)*Number(exp)>512)throw Error();
    const n=base.n**exp,d=base.d**exp;
    return negative?fraction(d,n):fraction(n,d);
  }
  function primary():Ratio{
    const token=t[i++];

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
const normalize=(s:string)=>s.trim().replace(/²/g,"^2").replace(/³/g,"^3").replace(/[×÷−]/g,c=>c==="×"?"*":c==="÷"?"/":"-");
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
  const problem=interpretProblem(input);
  if(problem)return problem.answer===undefined
    ? "Need more detail · "+problem.topic+"\n"+problem.work
    : problem.topic+"\nAnswer: "+problem.answer+"\n\n"+problem.work;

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
    const method=methods(s);
    if(method)return method;
    const extra=advanced(s);
    if(extra)return extra;
    if(!/\d/.test(s)||!/[+*/^=()-]/.test(s))return undefined;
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
// Expanded polynomials with integer coefficients. Index 0 is the constant, 13 is y.
function terms(input:string,system=false){
  if(/\d\s+\d/.test(input))throw Error();
  let rest=input.replace(/\s/g,"");
  if(!rest)throw Error();
  const values=Array<bigint>(14).fill(0n);
  if(!/^[+-]/.test(rest))rest="+"+rest;
  while(rest){
    const m=/^([+-])(?:(?:(\d+)\*?)?([xy])(?:\^(\d+))?|(\d+))/.exec(rest);
    if(!m)throw Error();
    const k=m[3]?Number(m[4]??1):0;
    if(k>(system?1:12)||(m[3]==="y"&&(!system||k!==1)))throw Error();
    const index=m[3]==="y"?13:k;
    values[index]=values[index]!+(m[1]==="-"?-1n:1n)*BigInt(m[2]??m[5]??1);
    rest=rest.slice(m[0].length);
  }
  return values;
}
function equation(input:string,system=false){
  const sides=input.split("=");
  if(sides.length!==2)throw Error();
  const rhs=terms(sides[1]!,system);
  const row=terms(sides[0]!,system).map((v,i)=>v-rhs[i]!);
  if(row.slice(3,13).some(Boolean))throw Error();
  return {a:row[1]!,b:row[13]!,c:-row[0]!,q:row[2]!};
}
function simultaneous(lines:string[]){
  const u=equation(lines[0]!,true),v=equation(lines[1]!,true);
  const d=u.a*v.b-u.b*v.a,dx=u.c*v.b-u.b*v.c,dy=u.a*v.c-u.c*v.a;
  if(!d)return dx||dy||[u,v].some(r=>!r.a&&!r.b&&r.c)?"No solution.":"Infinitely many solutions.";
  const x=fraction(dx,d),y=fraction(dy,d);
  if(![u,v].every(r=>r.a*x.n*y.d+r.b*y.n*x.d===r.c*x.d*y.d))throw Error();
  return "Elimination gives "+d+"x = "+dx+" and "+d+"y = "+dy+".\nx = "+display(x)+", y = "+display(y)+"\nChecked in both equations.";
}
function roots(input:string){
  const {q:a,a:b,c:rhs}=equation(input);
  if(!a)return b?"x = "+display(fraction(rhs,b)):rhs?"No solution.":"All real values of x work.";
  const d=b*b+4n*a*rhs,abs=d<0n?-d:d;
  let r=abs;
  while(r*r>abs)r=(r+abs/r)/2n;
  const steps="Discriminant b² − 4ac = "+d+".\nUse x = (−b ± √D)/(2a).\n";
  const base=display(fraction(-b,2n*a));
  if(!d)return steps+"Repeated root x = "+base;
  if(d<0n||r*r!==abs){
    const den=2n*(a<0n?-a:a);
    const offset=r*r===abs?display(fraction(r,den)):"√("+abs+")/"+den;
    return steps+(d<0n?"Complex roots":"Real roots")+": x = "+base+" ± "+offset+(d<0n?" i":"");
  }
  const answers=[fraction(-b-r,2n*a),fraction(-b+r,2n*a)];
  if(!answers.every(x=>a*x.n*x.n+b*x.n*x.d===rhs*x.d*x.d))throw Error();
  return steps+"x = "+answers.map(display).join(" or x = ")+"\nBoth roots checked by substitution.";
}
function calculus(input:string,integrate:boolean){
  const bounds=input.match(/\s+from\s+(-?\d+)\s+to\s+(-?\d+)$/);
  if(bounds&&!integrate)throw Error();
  const p=terms(integrate?input.slice(0,bounds?.index).replace(/\s*dx$/,""):input);
  const out:string[]=[];
  let total=fraction(0n);
  for(let i=12;i>=0;i--){
    const k=i+(integrate?1:-1);
    if(!p[i]||k<0)continue;
    const a=integrate?fraction(p[i]!,BigInt(k)):fraction(p[i]!*BigInt(i));
    if(bounds){
      const diff=BigInt(bounds[2]!)**BigInt(k)-BigInt(bounds[1]!)**BigInt(k);
      total=combine(total,"+",fraction(a.n*diff,a.d));
    }
    const magnitude=display(fraction(a.n<0n?-a.n:a.n,a.d));
    const sign=a.n<0n?(out.length?" − ":"-"):(out.length?" + ":"");
    out.push(sign+(k&&magnitude==="1"?"":magnitude)+(k?"x"+(k===1?"":"^"+k):""));
  }
  const result=out.join("")||"0";
  if(!integrate)return "Multiply each coefficient by its exponent and lower the exponent by one.\nf′(x) = "+result;
  const anti="Raise each exponent by one and divide by the new exponent.\nF(x) = "+result;
  return bounds?anti+"\nF("+bounds[2]+") − F("+bounds[1]+") = "+display(total):anti+" + C";
}
function advanced(s:string){
  const expr=s;
  const cmd=expr.match(/^(differentiate|derivative of|d\/dx|integrate|integral of)\s+(.+)$/);
  if(cmd)return calculus(cmd[2]!,cmd[1]!.startsWith("int"));
  const lines=expr.split(/\s*(?:;|,|\n| and )\s*/);
  if(lines.length===2&&/[xy]/.test(expr))return simultaneous(lines);
  if(expr.includes("x")&&expr.includes("="))return roots(expr);
  return undefined;
}

// Fast local methods. Accept whole questions only, with explicit units for angles.
function approx(value:number){
  if(!Number.isFinite(value))throw Error();
  return String(Number(value.toPrecision(10)));
}
type Basis="sin(x)"|"cos(x)"|"e^x";
function byParts(poly:bigint[],basis:Basis){
  // Apply integration by parts until the derivative of the polynomial vanishes.
  const pieces=new Map<Basis,bigint[]>();
  let factor=1n;
  for(let step=0;step<=12;step++){
    if(!poly.some(Boolean))break;
    if(basis==="sin(x)")factor=-factor;
    basis=basis==="sin(x)"?"cos(x)":basis==="cos(x)"?"sin(x)":basis;
    const row=pieces.get(basis)??Array<bigint>(13).fill(0n);
    for(let k=0;k<13;k++)row[k]=row[k]!+factor*poly[k]!;
    pieces.set(basis,row);
    poly=poly.slice(1).map((v,i)=>v*BigInt(i+1));
    poly.push(0n);
    factor=-factor;
  }
  const result:string[]=[];
  for(const [fn,row] of pieces){
    const termsOut:string[]=[];
    for(let k=12;k>=0;k--){
      const a=row[k]!;
      if(!a)continue;
      const abs=a<0n?-a:a;
      const sign=a<0n?(termsOut.length?" − ":"-"):(termsOut.length?" + ":"");
      termsOut.push(sign+(k&&abs===1n?"":String(abs))+(k?"x"+(k>1?"^"+k:""):""));
    }
    if(termsOut.length)result.push("("+termsOut.join("")+") · "+fn);
  }
  return "Use integration by parts repeatedly. Differentiate the polynomial and integrate the other factor until the polynomial vanishes.\nF(x) = "+(result.join(" + ")||"0")+" + C";
}
function methods(raw:string){
  const s=raw.toLowerCase().replace(/π/g,"pi").replace(/\s+/g," ").trim();
  const product=s.match(/^integrate (.+?)\s*\*?\s*(sin\(x\)|cos\(x\)|e\^x)(?:\s*dx)?$/);
  if(product){
    const prefix=product[1]!.trim();
    const wrapped=prefix.startsWith("(")&&prefix.endsWith(")");
    if(!wrapped&&(/[+-]/.test(prefix.slice(1))||/\d\s+\d/.test(prefix)))return undefined;
    const p=terms(wrapped?prefix.slice(1,-1):prefix);
    return byParts(p,product[2] as Basis);
  }
  const simple=s.match(/^(integrate|differentiate) (sin|cos|exp|ln)\(([+-]?\d{0,5})\*?x(?:\s*([+-])\s*(\d{1,5}))?\)(?:\s*dx)?$/);
  if(simple){
    const [,cmd,fn,coeff,sign,offset]=simple;
    if(((!coeff||coeff==="+"||coeff==="-")&&s.includes("*"))||(cmd==="differentiate"&&s.endsWith("dx")))return undefined;
    const a=Number(coeff==="-"?-1:coeff==="+"||!coeff?1:coeff);
    if(!a)return undefined;
    const arg="("+(coeff==="+"?"":coeff)+"x"+(sign?sign+offset:"")+")";
    const part=fn==="sin"?"cos"+arg:fn==="cos"?"sin"+arg:"exp"+arg;
    const domain=fn==="ln"?" for "+arg+" > 0":"";
    if(cmd==="differentiate"){
      const value=fn==="ln"?a+"/"+arg:(fn==="cos"?-a:a)+" · "+part;
      return "Use the chain rule. The inner derivative is "+a+".\nf′(x) = "+value+domain;
    }
    const value=fn==="ln"?"("+arg+" · ln"+arg+" − "+arg+")/"+a:part+"/"+(fn==="sin"?-a:a);
    return "Substitute u = "+arg+", so du = "+a+" dx.\nF(x) = "+value+" + C"+domain;
  }
  if(/^integrate 1\s*\/\s*x(?:\s*dx)?$/.test(s))return "F(x) = ln|x| + C on each interval excluding zero.";
  const trig=s.match(/^(sin|cos|tan)\(\s*(-?(?:\d{1,6}(?:\.\d+)?|(?:\d{1,5}\*?)?pi))\s*(?:\/\s*(\d{1,6}))?\s*(°|deg|degrees|rad)?\s*\)$/);
  if(trig){
    const [,fn,value,den,unit]=trig;
    const pi=value!.includes("pi"),degrees=!!unit&&unit!=="rad";
    if(!pi&&!unit)return "Specify degrees or radians, for example sin(30°) or sin(0.5 rad).";
    if(pi&&degrees||value!.includes("*")&&!/\d\*pi$/.test(value!))return undefined;
    const n=pi?Number(value!.replace(/\*?pi$/,"")||1):Number(value);
    const d=Number(den??1);
    if(!d)return "Division by zero is undefined.";
    const scale=value==="-pi"?-1:n;
    const x=scale/d*(pi?Math.PI:degrees?Math.PI/180:1);
    if(pi||degrees){
      const turns=scale*12/(d*(pi?1:180));
      if(Number.isInteger(turns)){
        const k=(turns%24+24)%24;
        if(fn==="tan"&&k%12===6)return "Undefined because cos(x) = 0.";
        if(fn==="tan"&&k%12===0||fn==="sin"&&k%12===0||fn==="cos"&&k%12===6)return "Result: 0";
      }
    }
    const answer=fn==="sin"?Math.sin(x):fn==="cos"?Math.cos(x):Math.tan(x);
    return "Angle in radians ≈ "+approx(x)+"\nResult ≈ "+approx(answer);
  }
  const log=s.match(/^(ln|log(?:_?(\d{1,6}(?:\.\d+)?))?)\((-?\d{1,12}(?:\.\d{1,12})?)\)$/);
  if(log){
    if(log[2]&&log[2].length>20)return undefined;
    const b=log[1]==="ln"?Math.E:Number(log[2]??10),x=Number(log[3]);
    if(x<=0||b<=0||b===1)return "Outside the real domain. The argument and base must be positive and the base cannot be 1.";
    return "Change of base: ln("+x+") / ln("+(log[1]==="ln"?"e":b)+")\nResult ≈ "+approx(Math.log(x)/Math.log(b));
  }
  const projectile=s.match(/^(?:a )?(?:ball|projectile) (?:is )?(?:launched|thrown|projected) at (\d{1,5}(?:\.\d+)?) m\/s (?:at |and )?(\d{1,2}(?:\.\d+)?)(?:°| degrees)(?: above (?:the )?horizontal)?[,.]? (?:find |calculate )?(?:the )?(?:range|maximum height|time of flight)(?:[,.]? (?:take )?g\s*=\s*(\d{1,3}(?:\.\d+)?)(?: m\/s\^2)?)?\.?$/);
  if(projectile){
    const speed=Number(projectile[1]),angle=Number(projectile[2]),g=Number(projectile[3]??9.8);
    if(!g||!speed||angle>90)return undefined;
    const theta=angle*Math.PI/180,ux=angle===90?0:speed*Math.cos(theta),uy=speed*Math.sin(theta),time=2*uy/g;
    return "Assume equal launch and landing heights, no drag and g = "+g+" m/s².\nHorizontal speed ≈ "+approx(ux)+" m/s. Vertical speed ≈ "+approx(uy)+" m/s.\nTime = 2uᵧ/g ≈ "+approx(time)+" s\nRange = uₓ × time ≈ "+approx(ux*time)+" m\nMaximum height = uᵧ²/(2g) ≈ "+approx(uy*uy/(2*g))+" m";
  }
  return undefined;
}
