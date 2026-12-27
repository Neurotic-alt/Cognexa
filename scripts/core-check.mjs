import {chromium} from "playwright-core";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const code=await readFile("public/cognexa-core.js");
const server=createServer((req,res)=>{
  if(req.url==="/cognexa-core.js"){res.setHeader("Content-Type","text/javascript");res.end(code);}
  else {res.setHeader("Content-Type","text/html");res.end("<!doctype html><title>Core test</title>");}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
  const page=await browser.newPage();
  page.on("console",msg=>console.log(msg.text().slice(0,150)));
  page.on("response",r=>{if(r.status()>=400)console.log(r.status(),new URL(r.url()).hostname,new URL(r.url()).pathname.slice(0,100))});
  await page.goto("http://127.0.0.1:"+server.address().port);
  const answerPromise=page.evaluate(()=>new Promise((resolve,reject)=>{
    const worker=new Worker("/cognexa-core.js",{type:"module"});
    worker.onerror=e=>reject(Error(e.message));
    const outputs=[];
    worker.onmessage=({data})=>{
      if(data.type==="error")reject(Error(data.detail));
      if(data.type==="ready"){console.log("Local Qwen loaded. Switching to offline mode.");window.loaded=true;}
      if(data.type==="answer"){
        console.log("Offline result",data.text.slice(0,200));
        outputs.push(data.text);
        if(outputs.length===1)worker.postMessage({type:"ask",prompt:"Explain photosynthesis in two short sentences for a student."});
        else resolve(outputs);
      }
    };
    window.worker=worker;
    worker.postMessage({type:"load"});
    setTimeout(()=>reject(Error("Worker timeout")),240000);
  })).then(x=>x);
  await Promise.race([page.waitForFunction(()=>window.loaded,null,{timeout:230000}),answerPromise]);
  await page.context().setOffline(true);
  await page.evaluate(()=>window.worker.postMessage({type:"ask",prompt:"What is 2 + 2? Respond with just the number."}));
  const answer=await answerPromise;
  assert.match(answer[1],/light|sun/i);
  assert.match(answer[0].trim(),/^(4|four)[.!]?$/i);
  console.log("Offline answer",answer.slice(0,120));
}finally{await browser.close();server.close()}
