import assert from "node:assert/strict";
import { chromium } from "playwright-core";


import { createServer, request } from "node:http";
let offline = false;
const proxy=createServer((req,res)=>{
  if(offline){req.socket.destroy();return;}
  const forward=request({hostname:"127.0.0.1",port:4173,path:req.url,method:req.method,headers:req.headers},reply=>{
    res.writeHead(reply.statusCode,reply.headers);
    reply.pipe(res);
  });
  forward.on("error",()=>res.destroy());
  req.pipe(forward);
});
await new Promise(resolve=>proxy.listen(0,"127.0.0.1",resolve));
proxy.unref();
const origin = "http://127.0.0.1:"+proxy.address().port;
  for (const width of [375, 1366]) {
    const context = await chromium.launchPersistentContext("",{channel:"chrome",headless:true, deviceScaleFactor:width===375?3:1, isMobile:width===375, hasTouch:width===375, viewport: { width, height: 820 }, reducedMotion: "reduce" });
    const page=await context.newPage();
    async function capture(name) {
      if(width!==375 || !process.env.COGNEXA_SHOTS) return;
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:process.env.COGNEXA_SHOTS+"/"+name+".png",animations:"disabled",clip:{x:0,y:0,width:375,height:750}});
    }
    page.setDefaultTimeout(30000);
    page.on("pageerror", e => console.error("Browser error", e.message));
    page.on("console", msg => { if (msg.type() === "error") console.error("Console", msg.text().slice(0, 250)); });
    try {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.accept());
    const button = name => page.getByRole("button", { name, exact: true });
    const checkWidth = async label => {
      const excess = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(excess <= 1, label + " exceeded viewport by " + excess + "px");
    };
    const visit = async path => {
      const response = await page.goto(origin + path, {waitUntil: "domcontentloaded"});
      assert.equal(response?.ok(), true, path);
      console.log("Guest visit", width, path);
    };
    for(const path of ["/privacy.html","/terms.html","/delete-account.html"]){
      await visit(path);
      await page.getByRole("heading",{level:1}).waitFor();
      assert.ok(await page.locator('a[href^="mailto:"]').count());
      await checkWidth(path);
    }
    await visit("/");
    await button("Continue as Guest").click();
    await button("Skip").click();
    await page.getByText("Daily goal", {exact:true}).first().waitFor();
    await page.getByRole("heading",{name:"Exam readiness",exact:true}).waitFor();
    await page.getByText(/Study reminders ·/).click();
    await button("Enable device alerts").waitFor();
    await page.getByText(/Study reminders ·/).click();
    await checkWidth("Dashboard");
    const marker=await page.locator('meta[name="cognexa-release"]').getAttribute("content",{timeout:4000});
    assert.ok(Number(marker)>0,"release marker");
    await page.route(origin+"/",route=>route.fulfill({contentType:"text/html",body:'<meta name="cognexa-release" content="'+(Number(marker)+1)+'">'}));
    await page.getByText(/Study reminders ·/).focus();
    await page.evaluate(()=>window.dispatchEvent(new Event("online")));
    await button("Update available · Reload Cognexa").waitFor({timeout:5000});
    await page.unroute(origin+"/");
    await button("Update available · Reload Cognexa").click();
    await page.getByRole("heading",{name:"Exam readiness",exact:true}).waitFor();
    console.log("Release detection passed",width);
    await capture("dashboard");
    await visit("/quiz");
    await button("Start adaptive mock").click();
    await page.getByRole("timer",{name:"Mock test countdown"}).waitFor();
    await page.locator("#question-9").waitFor();
    await visit("/quiz");
    await page.getByLabel("Timed mock test").check();
    await button("5 PCM numericals").click();
    await page.getByRole("timer",{name:"Mock test countdown"}).waitFor();
    assert.equal(await button("Check answer").count(),0);
    await capture("quiz");
    const question = page.locator("#question-0");
    await question.getByRole("radio").first().click();
    await question.getByRole("button", {name: "Flag", exact:true}).click();
    await page.locator("#question-1").getByRole("button", {name: /Skip/}).click();
    await button("Undo skip").click();
    await checkWidth("Quiz");
    await button("Submit answers").click();
    await button("Wrong & skipped").click();
    await page.getByText(/Recall cards/).click();
    await button("Reveal answer").click();
    await button("Got it").click();
    await button("Plan review tomorrow").first().click();
    await checkWidth("Results");
    await page.getByRole("link",{name:"Open ErrorGraph",exact:true}).click();
    await page.getByText(/Suggested connection based/).waitFor();
    await button("Misread · 0").click();
    await button("Misread · 1").waitFor();
    await button("Plan 15 min tomorrow").click();
    await page.reload();
    await button("Misread · 1").waitFor();
    await page.getByText("Scheduled · View planner").first().waitFor();
    await checkWidth("ErrorGraph");
    await capture("errorgraph");
    await visit("/companion");
    await page.getByText("Review my mistakes · ErrorGraph",{exact:true}).click();
    await page.getByText(/Last score/).first().waitFor();
    await page.getByRole("link",{name:"See ErrorGraph",exact:true}).waitFor();
    await checkWidth("Core review");
    await visit("/progress?view=errorgraph");
    if(width===375 && process.env.COGNEXA_SHOTS) {
      const promo=await context.newPage();
      await promo.setViewportSize({width:1024,height:500});
      const shot=await page.screenshot({clip:{x:0,y:0,width:375,height:750}});
      await promo.setContent(`<body style="margin:0;background:#f8f5ed;color:#35463b;font:600 24px Arial;display:flex;align-items:center;justify-content:center;gap:42px;overflow:hidden">
        <div style="width:475px">COGNEXA<div style="font:bold 61px/1.09 Georgia;margin:24px 0">Know what to<br>practise next</div>Explore your quiz results with ErrorGraph</div>
        <img style="width:310px;margin-top:42px;border:7px solid #35463b;border-radius:28px" src="data:image/png;base64,${shot.toString("base64")}"></body>`);
      await promo.screenshot({path:process.env.COGNEXA_SHOTS+"/feature.png",scale:"css",clip:{x:0,y:0,width:1024,height:500}});
      await promo.close();
    }
    await visit("/progress");
    await button("7 days").click();
    await page.getByText(/Daily breakdown/).click();
    const breakdown = page.locator('table[aria-label="Daily accuracy breakdown"]');
    await breakdown.getByText("Date", {exact:true}).waitFor();
    assert.equal(await breakdown.locator("tbody tr").count(), 7);
    assert.equal(await breakdown.locator("tbody tr").first().locator("td").nth(1).innerText(), "5");
    await checkWidth("Progress");
    await visit("/settings");
    const download = page.waitForEvent("download");
    await button("Download progress").click();
    const file = await download;
    const { readFile } = await import("node:fs/promises");
    const data = JSON.parse(await readFile(await file.path(), "utf8"));
    assert.equal(data.quizzes.reduce((n,q) => n + q.total, 0), 5);
    assert.ok(data.tasks.some(t => t.title.startsWith("Review ")));
    assert.ok(!("chat" in data));
    await checkWidth("Settings");
    for (const path of ["/planner", "/companion"]) {
      await visit(path);
      await page.getByRole("heading", {level:1}).first().waitFor();
      await checkWidth(path);
    }
    await visit("/settings");
    await button("Set up study plan").click();
    await page.locator('select[aria-label="Class"]').selectOption("Class 11");
    await button("NEET").click();
    await page.getByLabel("Also prepare for Boards").check();
    const future=new Date(Date.now()+10*86400000).toISOString().slice(0,10);
    await page.locator('input[type="date"]').fill(future);
    await button("Save settings").click();
    await visit("/");
    await page.getByText(/NEET · Class 11/).first().waitFor();
    await checkWidth("NEET dashboard");
    await page.getByRole("button",{name:/Chapter checklist/}).click();
    await page.getByLabel(/Cell biology/).first().check();
    await page.getByLabel("Chapter name").fill("Field notes");
    await button("Add chapter").click();
    await page.getByLabel("Remove Field notes").click();
    await checkWidth("Chapter tracker");
    await page.getByText(/Preview revision plan/).click();
    await button("Add sessions to planner").click();
    await page.getByText(/No extra sessions needed/).waitFor();
    await visit("/quiz");
    await button("Biology").waitFor();
    assert.equal(await button("Mathematics").count(),0);
    await checkWidth("NEET quiz");
    await visit("/settings");
    await button("JEE Advanced").click();
    await button("Save settings").click();
    await visit("/quiz");
    await button("Mathematics").waitFor();
    assert.equal(await button("Biology").count(),0);
    await visit("/settings");
    await page.locator('select[aria-label="Class"]').selectOption("Class 9");
    await button("Save settings").click();
    await visit("/quiz");
    await button("History").waitFor();
    await button("English").waitFor();
    await button("Biology").waitFor();
    await button("Mathematics").waitFor();
    for (const name of ["SAT","ACT"]) {
      await visit("/settings");
      await button(name).click();
      await button("Save settings").click();
      await visit("/");
      await page.getByRole("link",{name:name==="SAT"?"Reading and Writing":"Science (optional)",exact:true}).waitFor();
      await checkWidth(name);
    }
    await page.locator('select[aria-label="Switch profile"]').selectOption("neet");
    await page.getByText(/NEET · Class 11/).first().waitFor();
    await visit("/");
    await page.getByText(/NEET · Class 11/).first().waitFor();
    await visit("/quiz");
    const chooseExam=async name=>{
      await page.getByRole("combobox",{name:"Exam / Curriculum"}).click();
      await page.getByRole("option",{name,exact:true}).press("Enter");
    };
    await chooseExam("SAT");
    await button("English").waitFor();
    await chooseExam("MHT-CET");
    await button("Biology").waitFor();
    assert.equal(await button("English").count(),0);
    assert.equal(await page.getByRole("combobox",{name:"Subject",exact:true}).innerText(),"Mathematics");
    await page.clock.install();
    await visit("/quiz");
    await page.getByLabel("Timed mock test").check();
    await button("3 physics & chemistry numericals").click();
    await page.getByRole("timer",{name:"Mock test countdown"}).waitFor();
    await page.clock.fastForward(181000);
    await button("Retake all").waitFor();
    assert.equal(await page.getByRole("timer",{name:"Mock test countdown"}).count(),0);
    await visit("/companion");
    await button("Prepare weekly report").click();
    const draft=await page.getByRole("textbox",{name:"Your question"}).inputValue();
    assert.match(draft,/weekly performance report for NEET/);
    assert.match(draft,/0\/[123]/);
    console.log("Weekly draft passed",width);
    if(width===375){
      const session=await page.context().newCDPSession(page);
      const manifest=await session.send("Page.getAppManifest");
      assert.deepEqual(manifest.errors.filter(e=>e.critical),[]);
      const app=JSON.parse(manifest.data);
      assert.equal(app.display,"standalone");
      for(const size of [192,512]){
        const icon=app.icons.find(i=>i.sizes===size+"x"+size);
        const bytes=await (await page.request.get(origin+icon.src)).body();
        assert.equal(bytes.readUInt32BE(16),size);
        assert.equal(bytes.readUInt32BE(20),size);
      }
      const {installabilityErrors}=await session.send("Page.getInstallabilityErrors");
      console.log("Installability",JSON.stringify(installabilityErrors));
      assert.deepEqual(installabilityErrors,[]);
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      // Force a network failure inside the worker even if Chrome has a cached planner page.
      const routeURL=origin+"/planner?offline-test=1";
      offline=true;
      try {
        await page.goto(routeURL,{waitUntil:"domcontentloaded"});
        await page.getByText(/Reconnect to open/).waitFor();
      } finally { offline=false; }
      await page.getByRole("link",{name:"Try again"}).click();
      await page.getByText(/Reconnect to open/).waitFor({state:"hidden"});
      await page.getByRole("heading",{level:1}).first().waitFor();
      assert.equal(await page.getByText(/Reconnect to open/).count(),0);
      console.log("Offline recovery passed");
      await page.waitForLoadState("domcontentloaded");
      const manifestId=origin+"/";
      try {
        await session.send("PWA.install",{manifestId,installUrlOrBundleUrl:manifestId});
        console.log("Temporary Chrome install passed");
        await session.send("PWA.uninstall",{manifestId});
      } catch (err) { console.log("Install probe:",err.message); }
    }
    await visit("/settings");
    await button("University").click();
    await page.getByLabel("Degree or programme").fill("BA Philosophy");
    await page.getByLabel("Courses, separated by commas").fill("Ethics, Logic");
    await page.getByLabel("Saved chat history across all profiles").selectOption("3");
    await button("Save settings").click();
    await visit("/");
    await page.getByRole("heading",{name:"BA Philosophy"}).waitFor();
    await page.getByLabel("Question",{exact:true}).fill("What is validity?");
    await page.getByLabel("Answer",{exact:true}).fill("Truth-preserving inference");
    await button("Save card").click();
    await button("Reveal answer").click();
    await button("Got it").click();
    await checkWidth("University");
    await visit("/settings");
    await button("Single subject").click();
    await page.getByLabel("Subject name",{exact:true}).fill("Architecture");
    await button("Save settings").click();
    await visit("/");
    await page.getByRole("heading",{name:"Architecture"}).waitFor();
    assert.equal(await page.getByText("What is validity?").count(),0);
    await checkWidth("Single subject");
    await page.locator('select[aria-label="Switch profile"]').selectOption("university");
    await button("Review early").click();
    await page.getByText("What is validity?",{exact:true}).first().waitFor();
    await page.getByLabel("Question",{exact:true}).fill("What is soundness?");
    await page.getByLabel("Answer",{exact:true}).fill("Validity with true premises");
    await button("Save card").click();
    await page.getByRole("link",{name:"Quiz from your cards"}).click();
    await button("Quiz · Ethics").click();
    await page.locator("#question-1").waitFor();
    await checkWidth("Card quiz");
    await button("Submit answers").click();
    await button("Retake all").waitFor();
    await visit("/companion");
    await page.getByRole("textbox",{name:"Your question"}).fill("soundness");
    await button("Send").click();
    await page.getByText("Library results",{exact:true}).first().waitFor();
    await page.getByText(/Validity with true premises/).first().waitFor();
    await checkWidth("Library search");
    if(width===375){
      const image=await page.evaluate(()=>{
        const c=document.createElement("canvas");c.width=850;c.height=480;
        const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,850,240);
        ctx.fillStyle="black";ctx.font="60px Arial";ctx.fillText("Calculate 42 + 15",70,140);ctx.fillText("Unrelated 999",70,380);
        return c.toDataURL().split(",")[1];
      });
      await page.getByLabel("Question image",{exact:true}).setInputFiles({name:"module.png",mimeType:"image/png",buffer:Buffer.from(image,"base64")});
      const preview=page.getByAltText("Question preview",{exact:true});
      await preview.waitFor();
      assert.equal(await page.getByLabel("Core study prompt").isVisible(),false);
      await preview.evaluate(img=>img.decode());
      const prompt=page.getByLabel("Core study prompt");
      await prompt.waitFor({timeout:105000});
      const rect=await preview.boundingBox();
      await preview.click({position:{x:4,y:4}});
      await preview.click({position:{x:rect.width-4,y:rect.height*0.5}});
      await prompt.waitFor({timeout:105000});
      const scan=await prompt.inputValue();
      assert.match(scan,/42.*15/);assert.doesNotMatch(scan,/999/);
      await checkWidth("Scan preview");
      const moduleImage=await page.evaluate(()=>{
        const canvas=document.createElement("canvas");canvas.width=1100;canvas.height=480;
        const ctx=canvas.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,1100,480);
        ctx.fillStyle="black";ctx.font="36px serif";
        ["Two particles of masses 4 kg and 6 kg are","separated by a distance of 20 m and are moving","towards each other under mutual force of attraction,","the position of the point where they meet is","112m from 4 kg body Ey","} 12m from 6 kg body","8 m from 4 kg body +4"].forEach((line,i)=>ctx.fillText(line,40,60+i*58));
        return canvas.toDataURL().split(",")[1];
      });
      await page.getByLabel("Question image",{exact:true}).setInputFiles({name:"particles.png",mimeType:"image/png",buffer:Buffer.from(moduleImage,"base64")});
      await page.getByText(/Answer: 12 m from the 4 kg body/).waitFor({timeout:105000});
      await prompt.fill("Two particles of masses 4 kg and 6g are separated by a distance of 20, and are moving towards each othe under mutual force of attraction, the position of the point where they mee! 18");
      await button("Run Core").click();
      await page.getByText(/With these values, they meet 12 m/).waitFor();
      await page.getByLabel("Distance (m)",{exact:true}).fill("30");
      await page.getByText(/With these values, they meet 18 m/).waitFor();
      await prompt.fill("TWO particles of masses kg and 6 4 the | are separated by 2 distance 20m and are moving towards : under mutual force of attra position of the point where is 2)12m from 6 kg body");
      await button("Run Core").click();
      await page.getByText(/Complete the missing/).waitFor();
      await page.getByLabel("First mass (kg)",{exact:true}).fill("4");
      await page.getByText(/With these values, they meet 12 m/).waitFor();
      await checkWidth("Photo value repair");
      await page.getByLabel("Core study prompt").fill("42 + 15");
      await button("Run Core").click();
      await page.getByText(/Result: 57/).waitFor();
    }
    await page.getByLabel("Core study prompt").fill("3x + 7 = 22");
    await button("Run Core").click();
    await page.getByText(/x = 5/).first().waitFor();
    await page.getByLabel("Core study prompt").fill("2 + 2 = 14");
    await button("Run Core").click();
    await page.getByText(/Mismatch.*equals 4/).first().waitFor();
    await page.getByLabel("Core study prompt").fill("Kinetic energy");
    await button("Run Core").click();
    await page.getByText(/Core reference · Kinetic energy/).waitFor();
    await page.getByText(/Advanced maths · try an example/).click();
    await page.getByRole("button",{name:/Quadratic x/}).click();
    await button("Run Core").click();
    await page.getByText(/Both roots checked by substitution/).waitFor();
    await checkWidth("Advanced maths");
    await page.getByRole("button",{name:/^Integration by parts/}).click();
    await button("Run Core").click();
    await page.getByText(/Use integration by parts repeatedly/).waitFor();
    await checkWidth("Integration by parts");
    await page.getByRole("button",{name:/^Projectile motion A ball/}).click();
    await button("Run Core").click();
    await page.getByText(/Range .*40 m/).waitFor();
    await page.getByText("Formula and science library",{exact:true}).click();
    await page.getByLabel("Search formulas and concepts").fill("osmosis");
    await page.getByText("Osmosis",{exact:true}).click();
    await page.getByText(/lower water potential/).first().waitFor();
    await checkWidth("Core library");
    await page.getByText("Formula and science library",{exact:true}).click();
    await page.getByText(/JEE word problems · try an example/).click();
    for(const [label,answer] of [["Circuit power","72 W"],["Mass to molarity","0.2 M"],["Balance point","40 cm"],["Radiant energy","2400 J"],["Electrolysis","60 A"],["Apparent weight","60 N"],["Parallel resistors","2 Ω"],["Series resistors","13 Ω"],["Arithmetic progression","47"],["Geometric progression","765"],["Molarity","0.5 M"],["Dilution","0.4 M"],["Count digits","72"],["Radiation shields","1/4"],["Gas coefficients","-6.25 mol/dm³"]]){
      await page.getByRole("button",{name:new RegExp("^"+label)}).click();
      const started=performance.now();
      await button("Run Core").click();
      await page.getByText("Answer: "+answer,{exact:false}).first().waitFor();
      console.log("Core browser response",width,label,Math.round(performance.now()-started),"ms");
      await checkWidth(label);
    }
    await page.getByText(/Enable Qwen on this device/).click();
    await button("Download and start Qwen").waitFor();
    await checkWidth("Cognexa Core");
    console.log("Campus and privacy passed",width);
    console.log("Preparation profiles passed", width);
    assert.deepEqual(errors, []);
    console.log("Smoke passed at " + width + "px");
    } catch (error) {
      console.error("Guest test failed", width, page.url(), (await page.locator("body").innerText({timeout:3000})).slice(0,1400));
      throw error;
    }
    finally { await context.close(); }
  }
