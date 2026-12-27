import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const origin = "http://127.0.0.1:4173";
try {
  for (const width of [375, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: "reduce" });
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
    const capture = async name => {
      if (width !== 1366) return;
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(700);
      const data=(await page.screenshot({type:"jpeg", quality:87, animations:"disabled"})).toString("base64");
      for(let i=0;i<data.length;i+=3500) console.log("GALLERY_"+name+"_"+i+"_"+data.slice(i,i+3500));
    };
    await visit("/");
    await button("Continue as Guest").click();
    await button("Skip").click();
    await page.getByText("Daily goal", {exact:true}).first().waitFor();
    await checkWidth("Dashboard");
    await visit("/quiz");
    await page.getByLabel("Timed mock test").check();
    await button("5 PCM numericals").click();
    await page.getByRole("timer",{name:"Mock test countdown"}).waitFor();
    assert.equal(await button("Check answer").count(),0);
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
    await capture("quiz");
    await visit("/settings");
    await button("JEE Advanced").click();
    await capture("setup");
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
      if(name==="ACT") await capture(name);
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
    console.log("Preparation profiles passed", width);
    assert.deepEqual(errors, []);
    console.log("Smoke passed at " + width + "px");
    } catch (error) {
      console.error("Guest test failed", width, page.url(), (await page.locator("body").innerText({timeout:3000})).slice(0,1400));
      throw error;
    }
    await page.close();
  }
} finally {
  await browser.close();
}
