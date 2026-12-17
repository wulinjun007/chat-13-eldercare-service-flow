// 验证运行器：本地静态服务 + Playwright 交互测试（旧 18 条 + 新 20 条）+ axe-core + 溢出 + 减弱动效 + 截图
// 用法：PW_PATH="$(npm root -g)/playwright/index.mjs" AXE_PATH=/path/to/axe.min.js node tests/run.mjs [--shots]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW_PATH = process.env.PW_PATH || "playwright";
const AXE_PATH = process.env.AXE_PATH || "";
const SHOTS = process.argv.includes("--shots");
const SHOT_DIR = process.env.SHOT_DIR || "/tmp/eldercare-work/shots";
const { chromium } = await import(PW_PATH);

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".md": "text/markdown; charset=utf-8", ".ico": "image/x-icon" };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let p = path.join(ROOT, urlPath === "/" ? "/index.html" : urlPath);
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (err, buf) => {
    if (err) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("not found"); }
    res.writeHead(200, { "content-type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
    res.end(buf);
  });
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const out = { base: BASE, startedAt: new Date().toISOString(), checks: {} };

// ---------- 1. 桌面：交互测试 + axe + 溢出 ----------
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200)); });
page.on("pageerror", e => errors.push("pageerror: " + String(e).slice(0, 200)));
await page.goto(BASE, { waitUntil: "load" });
await page.waitForTimeout(600);
await page.click("#top"); // focus body-ish
const oldMod = await import(pathToFileURL(path.join(ROOT, "tests/ui.interact.mjs")).href);
const r1 = await oldMod.default(page);
out.checks.ui_original = { pass: r1.pass, fail: r1.fail, log: r1.log };
await page.goto(BASE, { waitUntil: "load" });
await page.waitForTimeout(500);
const newMod = await import(pathToFileURL(path.join(ROOT, "tests/ui.redesign.mjs")).href);
const r2 = await newMod.default(page);
out.checks.ui_redesign = { pass: r2.pass, fail: r2.fail, log: r2.log };
out.checks.console_errors = errors;

// 溢出：1440 与 390
const overflowOf = async (pg) => pg.evaluate(() => ({ x: Math.max(0, document.documentElement.scrollWidth - window.innerWidth), y: document.documentElement.scrollHeight }));
out.checks.overflow_desktop = await overflowOf(page);

// 滚一遍触发全部 reveal，再回到顶部做 axe
await page.evaluate(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < h; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); });
await page.addStyleTag({ content: "*{transition:none!important;animation:none!important}" });
await page.evaluate(() => document.querySelectorAll(".reveal,.reveal-scale").forEach(e => e.classList.add("in")));
await page.waitForTimeout(300);
if (AXE_PATH && fs.existsSync(AXE_PATH)) {
  const axeSrc = fs.readFileSync(AXE_PATH, "utf8");
  await page.addScriptTag({ content: axeSrc });
  const r = await page.evaluate(async () => { const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } }); return { version: axe.version, violations: res.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes.slice(0, 4).map(x => x.target.join(" ")) })), passes: res.passes.length, incomplete: res.incomplete.map(i => ({ id: i.id, n: i.nodes.length, sample: i.nodes.slice(0, 5).map(x => x.target.join(" ")) })) }; });
  out.checks.axe_desktop = r;
} else { out.checks.axe_desktop = { skipped: "AXE_PATH not set" }; }

// 截图（可选）
if (SHOTS) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const ids = ["top", "tool", "s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08", "s09", "s10", "s11", "s12", "verify"];
  for (const id of ids) {
    await page.evaluate((id) => { const el = document.getElementById(id); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (id === "top" ? 0 : 52), behavior: "instant" }); }, id);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOT_DIR, `d-${id}.png`) });
  }
  await page.evaluate(() => { const el = document.getElementById("tool"); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: "instant" }); });
  await page.waitForTimeout(900);
  await page.locator("#dia").screenshot({ path: path.join(SHOT_DIR, "el-dia.png") });
  await page.locator("#s06 .ladder-wrap svg").screenshot({ path: path.join(SHOT_DIR, "el-ladder.png") });
  await page.locator("#s03 .cards figure").first().screenshot({ path: path.join(SHOT_DIR, "el-card1.png") });
  await page.locator("#s03 .wide img").screenshot({ path: path.join(SHOT_DIR, "el-branch.png") });
}
await ctx.close();

// ---------- 2. 手机 390px ----------
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mp = await mctx.newPage();
const merrors = [];
mp.on("console", m => { if (m.type() === "error") merrors.push("console: " + m.text().slice(0, 200)); });
mp.on("pageerror", e => merrors.push("pageerror: " + String(e).slice(0, 200)));
await mp.goto(BASE, { waitUntil: "load" });
await mp.waitForTimeout(600);
out.checks.overflow_mobile = await overflowOf(mp);
out.checks.mobile_console_errors = merrors;
const mOld = await oldMod.default(mp);
out.checks.ui_mobile = { pass: mOld.pass, fail: mOld.fail, log: mOld.log.filter(x => x.startsWith("FAIL")) };
// 手机宽度下点一下电话按钮仍可操作
await mp.click('#scrBtns button[data-ev="approve"]');
out.checks.mobile_flow = { state: await mp.textContent("#scrState") };
await mp.addStyleTag({ content: "*{transition:none!important;animation:none!important}" });
await mp.evaluate(() => document.querySelectorAll(".reveal,.reveal-scale").forEach(e => e.classList.add("in")));
await mp.waitForTimeout(300);
if (AXE_PATH && fs.existsSync(AXE_PATH)) {
  const axeSrc = fs.readFileSync(AXE_PATH, "utf8");
  await mp.addScriptTag({ content: axeSrc });
  const r = await mp.evaluate(async () => { const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } }); return { version: axe.version, violations: res.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 4).map(x => x.target.join(" ")) })), passes: res.passes.length }; });
  out.checks.axe_mobile = r;
}
if (SHOTS) {
  await mp.evaluate(() => window.scrollTo(0, 0)); await mp.waitForTimeout(600);
  await mp.screenshot({ path: path.join(SHOT_DIR, "m-top.png") });
  for (const id of ["tool", "s01", "s06", "s07", "s12"]) {
    await mp.evaluate((id) => { const el = document.getElementById(id); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 52, behavior: "instant" }); }, id);
    await mp.waitForTimeout(800);
    await mp.screenshot({ path: path.join(SHOT_DIR, `m-${id}.png`) });
  }
}
await mctx.close();

// ---------- 3. 减弱动效 ----------
const rctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const rp = await rctx.newPage();
await rp.goto(BASE, { waitUntil: "load" });
await rp.waitForTimeout(400);
const motion = await rp.evaluate(() => {
  const reveals = [...document.querySelectorAll(".reveal, .reveal-scale")];
  const hidden = reveals.filter(e => parseFloat(getComputedStyle(e).opacity) < 0.99).length;
  const demo = document.querySelector(".ease-demo i");
  return { reveals: reveals.length, hidden, easeAnim: demo ? getComputedStyle(demo).animationName : null };
});
out.checks.reduced_motion = motion;
await rctx.close();

await browser.close();
server.close();

// ---------- 汇总 ----------
const sha = (f) => crypto.createHash("md5").update(fs.readFileSync(path.join(ROOT, f))).digest("hex");
out.md5 = { "index.html": sha("index.html"), "styles.css": sha("styles.css"), "app.js": sha("app.js") };
fs.mkdirSync(path.join(ROOT, "trials"), { recursive: true });
const stripLog = (o) => ({ ...o, log: undefined });
fs.writeFileSync(path.join(ROOT, "trials/verify.json"), JSON.stringify(out, null, 1));
const c = out.checks;
console.log(JSON.stringify({
  ui_original: { pass: c.ui_original.pass, fail: c.ui_original.fail, fails: c.ui_original.log.filter(x => x.startsWith("FAIL")) },
  ui_redesign: { pass: c.ui_redesign.pass, fail: c.ui_redesign.fail, fails: c.ui_redesign.log.filter(x => x.startsWith("FAIL")) },
  ui_mobile: c.ui_mobile,
  console_errors: c.console_errors, mobile_console_errors: c.mobile_console_errors,
  overflow: { desktop: c.overflow_desktop, mobile: c.overflow_mobile },
  axe_desktop: c.axe_desktop.skipped ? c.axe_desktop : { violations: c.axe_desktop.violations, passes: c.axe_desktop.passes, incomplete: c.axe_desktop.incomplete },
  axe_mobile: c.axe_mobile ? { violations: c.axe_mobile.violations, passes: c.axe_mobile.passes } : "skipped",
  reduced_motion: c.reduced_motion,
  md5: out.md5
}, null, 1));
