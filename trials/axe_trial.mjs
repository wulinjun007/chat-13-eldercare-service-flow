import fs from "fs";
const src = fs.readFileSync("/workspace/chat-sites/_w1314/node/node_modules/axe-core/axe.min.js", "utf8");
export default async function (page) {
  await page.addScriptTag({ content: src });
  const r = await page.evaluate(async () => { const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } }); return { version: axe.version, violations: res.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes.slice(0, 3).map(x => x.target.join(" ")) })), passes: res.passes.length, incomplete: res.incomplete.length }; });
  return r;
}
