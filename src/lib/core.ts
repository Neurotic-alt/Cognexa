export function solve(input:string){
  const s=input.trim().replace(/\s*=\s*\?$/,"").replace(/[×÷−]/g,c=>c==="×"?"*":c==="÷"?"/":"-");
  const eq=s.match(/^([+-]?(?:\d+(?:\.\d+)?)?)\s*x\s*([+-])\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)$/i);
  if(eq){
    const a=eq[1]==="-"?-1:Number(eq[1]==="+"?"1":eq[1]||1), b=Number(eq[2]!+eq[3]!), c=Number(eq[4]);
    if(!a)return b===c?"All real values of x work.":"No solution.";
    if([a,b,c,c-b,(c-b)/a].every(Number.isFinite))return "Subtract ("+b+") from both sides.\n"+a+"x = "+(c-b)+"\nDivide by "+a+".\nx = "+((c-b)/a);
  }
  const m=s.match(/^(-?\d+(?:\.\d+)?)\s*([-+*/])\s*(-?\d+(?:\.\d+)?)\s*=?$/);
  if(!m)return;
  const a=Number(m[1]),b=Number(m[3]),op=m[2];
  if(op==="/"&&!b)return "Division by zero is undefined.";
  const result=op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:a/b;
  if(Number.isFinite(result))return "Result: "+Number(result.toPrecision(14));
  return undefined;
}
