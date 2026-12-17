import { createMachine, createActor } from "xstate";
import { createRequire } from "module";
const F = createRequire(import.meta.url)("../lib/flow-core.js");
// 把站内转移表原样转成 xstate 定义（@prev 用 history 无法直接表达，费用疑问返回改成回到 pending/confirmed 两个具体入口测试）
const states = {};
for (const [k, tr] of Object.entries(F.T)) {
  const on = {};
  for (const [ev, to] of Object.entries(tr)) if (to !== "@prev") on[ev] = { target: to };
  states[k] = k === "done" ? { type: "final" } : { on };
}
states.feeAsk = { on: { back: { target: "pending" } } };
const m = createMachine({ id: "elderBooking", initial: "pending", states });
const paths = {
  "正常": ["approve", "finish"],
  "超时": ["expire", "remind", "approve", "finish"],
  "人工退回": ["reject", "reschedule", "pickFree", "approve", "finish"],
  "改期撞车": ["approve", "reschedule", "pickBusy", "pickFree", "approve", "finish"],
  "服务未完成": ["approve", "fail", "reschedule", "pickFree", "approve", "finish"],
  "非法事件": ["finish"]
};
const out = {};
for (const [name, evs] of Object.entries(paths)) {
  const a = createActor(m).start(); const trace = [a.getSnapshot().value];
  for (const e of evs) { a.send({ type: e }); trace.push(a.getSnapshot().value); }
  out[name] = { trace, status: a.getSnapshot().status };
}
console.log(JSON.stringify(out, null, 1));
