// 适老预约流程：状态机 + 验收检查（无依赖，浏览器与 Node 通用）
(function (root) {
  // 状态文案：前 5 条来源：用户 Grok 对话，未独立核验；其余为本站补写
  var STATES = {
    pending:   { name: "待家属确认", copy: "等儿子点头同意，就能出门散步啦", src: "对话", tone: "wait" },
    confirmed: { name: "已确认", copy: "时间定好了，到点有人来陪您", src: "对话", tone: "ok" },
    resched:   { name: "改期中", copy: "正在换时间，等儿子再确认一下", src: "对话", tone: "wait" },
    done:      { name: "已完成", copy: "这次服务顺利结束", src: "对话", tone: "ok" },
    conflict:  { name: "时间冲突", copy: "时间撞车了，请换一个时段", src: "对话", tone: "bad" },
    rejected:  { name: "家属未同意", copy: "儿子这次没同意。可以换个时间再问，或者请工作人员打电话说明", src: "本站", tone: "bad" },
    timeout:   { name: "授权超时", copy: "儿子 24 小时还没回复，我们已经提醒他。您也可以请工作人员帮忙联系", src: "本站", tone: "bad" },
    feeAsk:    { name: "费用疑问", copy: "这次 50 元已经包含在月套餐里，不用另外付钱。还有疑问可以找工作人员", src: "本站", tone: "wait" },
    undone:    { name: "服务未完成", copy: "这次服务没有做完，不会扣费。工作人员会联系您重新约时间", src: "本站", tone: "bad" },
    reschFail: { name: "改期失败", copy: "新时间没约上，原来的时间还保留着", src: "本站", tone: "bad" }
  };
  // 转移表：事件 → 下一状态。没有列出的事件在该状态下不可用
  var T = {
    pending:   { approve: "confirmed", reject: "rejected", expire: "timeout", askFee: "feeAsk" },
    confirmed: { reschedule: "resched", finish: "done", fail: "undone", askFee: "feeAsk" },
    resched:   { pickFree: "pending", pickBusy: "conflict", reschError: "reschFail" },
    conflict:  { pickFree: "pending", keepOld: "confirmed" },
    rejected:  { reschedule: "resched", staff: "pending" },
    timeout:   { remind: "pending", staff: "pending" },
    feeAsk:    { back: "@prev" },
    undone:    { reschedule: "resched" },
    reschFail: { keepOld: "confirmed", reschedule: "resched" },
    done:      {}
  };
  var EVENTS = { approve: "家属同意", reject: "家属拒绝", expire: "24 小时没回复（模拟）", askFee: "问费用", reschedule: "申请改期", finish: "服务完成", fail: "服务没做完", pickFree: "选空闲时段", pickBusy: "选已被占的时段", reschError: "改期提交失败（模拟）", keepOld: "保留原时间", staff: "联系工作人员", remind: "再提醒一次", back: "看懂了，返回" };
  function events(state) { return Object.keys(T[state] || {}); }
  function step(s, ev) {
    var nxt = (T[s.state] || {})[ev];
    if (!nxt) return { state: s.state, prev: s.prev, taps: s.taps, log: s.log.concat(["「" + (EVENTS[ev] || ev) + "」在「" + STATES[s.state].name + "」时不可用"]), ok: false };
    if (nxt === "@prev") nxt = s.prev || "pending";
    return { state: nxt, prev: s.state, taps: s.taps + 1, log: s.log.concat([STATES[s.state].name + " → " + STATES[nxt].name + "（" + EVENTS[ev] + "）"]), ok: true };
  }
  function init() { return { state: "pending", prev: null, taps: 0, log: [] }; }
  // 每个状态都要有出路：除「已完成」外至少一个事件，且能回到 pending/confirmed/done 之一
  function reachable(from) {
    var seen = {}, q = [from];
    while (q.length) { var x = q.shift(); if (seen[x]) continue; seen[x] = 1; Object.keys(T[x] || {}).forEach(function (e) { var n = T[x][e]; if (n !== "@prev") q.push(n); }); }
    return seen;
  }
  function audit() {
    var dead = [], stuck = [];
    Object.keys(STATES).forEach(function (k) {
      if (k !== "done" && !events(k).length) dead.push(k);
      var r = reachable(k); if (k !== "feeAsk" && !r.done) stuck.push(k);
    });
    return { dead: dead, stuck: stuck };
  }
  // WCAG 相对亮度与对比度
  function lum(hex) {
    hex = String(hex).replace("#", ""); if (hex.length === 3) hex = hex.split("").map(function (c) { return c + c; }).join("");
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    var c = [0, 2, 4].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); if (x == null || y == null) return null; var hi = Math.max(x, y), lo = Math.min(x, y); return Math.round((hi + 0.05) / (lo + 0.05) * 100) / 100; }
  var MED = ["诊断", "用药", "服药", "注射", "输液", "血压", "血糖", "处方", "护理操作", "换药", "翻身", "吸痰", "鼻饲", "康复治疗"];
  function medScan(text) { return MED.filter(function (w) { return String(text || "").indexOf(w) >= 0; }); }
  // 两套标准：对话目标（未核验）与工信部适老化规范最低要求（2026-12-17 已读原文核对）
  var STD = {
    chat: { name: "对话里的设计目标", body: 24, title: 32, ratio: 7, hit: 60, steps: 3 },
    miit: { name: "工信部 APP 适老化规范（适老版最低）", body: 18, title: null, ratio: 4.5, ratioLarge: 3, hit: 60, steps: null }
  };
  function check(p, key) {
    var s = STD[key], out = [];
    function add(name, need, val, pass) { out.push({ name: name, need: need, val: val, pass: pass }); }
    add("正文字号", "≥" + s.body + "pt", p.body + "pt", +p.body >= s.body);
    if (s.title) add("标题字号", "≥" + s.title + "pt", p.title + "pt", +p.title >= s.title);
    var cr = contrast(p.fg, p.bg), need = s.ratio;
    if (key === "miit" && +p.body > 18) need = s.ratioLarge;
    add("文字对比度", "≥" + need + ":1", cr == null ? "颜色格式有误" : cr + ":1", cr != null && cr >= need);
    add("按钮热区", "≥" + s.hit + "×" + s.hit, p.hit + "×" + p.hit, +p.hit >= s.hit);
    if (s.steps) add("核心路径步数", "≤" + s.steps + " 步", p.steps + " 步", +p.steps <= s.steps);
    if (key === "chat") {
      add("语音播报", "支持", p.voice ? "有" : "无", !!p.voice);
      add("费用说明", "写明已含套餐或需额外支付", p.fee ? "有" : "无", !!p.fee);
      add("回执字段", "实际时间 + 费用 + 满意度", p.receipt ? "齐全" : "不全", !!p.receipt);
      var m = medScan(p.copy); add("无医疗诊断或护理操作描述", "文案不出现医疗词", m.length ? "出现：" + m.join("、") : "未出现", !m.length);
    }
    return out;
  }
  function toMd(p, a, b) {
    var L = ["# 适老服务界面验收单", "", "参数：正文 " + p.body + "pt，标题 " + p.title + "pt，文字 " + p.fg + " / 背景 " + p.bg + "，热区 " + p.hit + "，核心路径 " + p.steps + " 步", ""];
    [[STD.chat.name + "（来源：用户 Grok 对话，未独立核验）", a], [STD.miit.name + "（已对照规范原文）", b]].forEach(function (x) {
      L.push("## " + x[0], "", "| 项目 | 要求 | 实测 | 结果 |", "|---|---|---|---|");
      x[1].forEach(function (i) { L.push("| " + i.name + " | " + i.need + " | " + i.val + " | " + (i.pass ? "通过" : "不通过") + " |"); });
      L.push("");
    });
    return L.join("\n");
  }
  // 一键场景：每条都能从「待家属确认」走到「已完成」，后半是 6 类异常各一条
  var SCENARIOS = [
    { key: "normal",   name: "正常预约",     kind: "ok",  events: ["approve", "finish"] },
    { key: "fee",      name: "费用疑问",     kind: "err", events: ["askFee", "back", "approve", "finish"] },
    { key: "timeout",  name: "授权超时",     kind: "err", events: ["expire", "remind", "approve", "finish"] },
    { key: "reject",   name: "家属未同意",   kind: "err", events: ["reject", "reschedule", "pickFree", "approve", "finish"] },
    { key: "conflict", name: "时间冲突",     kind: "err", events: ["approve", "reschedule", "pickBusy", "keepOld", "finish"] },
    { key: "reschfail",name: "改期失败",     kind: "err", events: ["approve", "reschedule", "reschError", "keepOld", "finish"] },
    { key: "undone",   name: "服务未完成",   kind: "err", events: ["approve", "fail", "reschedule", "pickFree", "approve", "finish"] }
  ];
  function runScenario(key) { var sc = SCENARIOS.filter(function (x) { return x.key === key; })[0]; if (!sc) return null; return sc.events.reduce(function (s, e) { return step(s, e); }, init()); }
  var api = { STATES: STATES, T: T, EVENTS: EVENTS, events: events, step: step, init: init, audit: audit, contrast: contrast, medScan: medScan, STD: STD, check: check, toMd: toMd, SCENARIOS: SCENARIOS, runScenario: runScenario };
  if (typeof module !== "undefined") module.exports = api; else root.FlowCore = api;
})(this);
