(function () {
  var F = window.FlowCore, $ = function (s) { return document.querySelector(s); };
  var s = F.init();
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); }
  function speak(t) { try { if (window.speechSynthesis) { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.lang = "zh-CN"; u.rate = 0.9; speechSynthesis.speak(u); } } catch (e) {} }
  function render() {
    var st = F.STATES[s.state];
    $("#scr").className = "screen tone-" + st.tone;
    $("#scrState").textContent = st.name;
    $("#scrCopy").textContent = st.copy;
    $("#scrSrc").textContent = st.src === "对话" ? "文案来源：用户 Grok 对话，未独立核验" : "文案：本站补写";
    var evs = F.events(s.state);
    $("#scrBtns").innerHTML = evs.length ? evs.map(function (e, i) { return '<button type="button" class="' + (i === 0 ? "pri" : "sec") + '" data-ev="' + e + '">' + esc(F.EVENTS[e]) + "</button>"; }).join("") : '<p class="end">流程结束。回执：实际时间 14:00–15:00，费用 50 元（已含月套餐），请给这次服务打个分。</p>';
    $("#taps").textContent = s.taps;
    $("#tapWarn").hidden = s.taps <= 3 || s.state !== "done";
    $("#log").innerHTML = s.log.slice().reverse().map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") || "<li>还没有操作。按屏幕上的按钮走一遍流程。</li>";
    document.querySelectorAll("#dia [data-s]").forEach(function (n) { n.classList.toggle("on", n.getAttribute("data-s") === s.state); });
  }
  $("#scrBtns").addEventListener("click", function (e) { var b = e.target.closest("button[data-ev]"); if (!b) return; s = F.step(s, b.dataset.ev); render(); if ($("#voice").checked) speak(F.STATES[s.state].name + "。" + F.STATES[s.state].copy); });
  $("#staffBtn").addEventListener("click", function () { s = { state: s.state, prev: s.prev, taps: s.taps, log: s.log.concat(["在「" + F.STATES[s.state].name + "」时请工作人员联系（状态不变）"]) }; $("#staffMsg").textContent = "已通知前台，工作人员会打电话给您（演示，不会真的发出）。"; render(); });
  $("#reset").addEventListener("click", function () { s = F.init(); $("#staffMsg").textContent = "有不明白的，随时按上面的按钮，或拨打前台电话（虚构）"; render(); });
  $("#say").addEventListener("click", function () { var st = F.STATES[s.state]; speak(st.name + "。" + st.copy); });
  // 验收检查器
  function params() {
    var f = $("#acc").elements;
    return { body: +f.body.value, title: +f.title.value, fg: f.fg.value.trim(), bg: f.bg.value.trim(), hit: +f.hit.value, steps: +f.steps.value, voice: f.voice.checked, fee: f.fee.checked, receipt: f.receipt.checked, copy: f.copy.value };
  }
  function table(items) { return '<table><thead><tr><th>项目</th><th>要求</th><th>实测</th><th>结果</th></tr></thead><tbody>' + items.map(function (i) { return '<tr class="' + (i.pass ? "p" : "f") + '"><td>' + esc(i.name) + "</td><td>" + esc(i.need) + "</td><td>" + esc(i.val) + "</td><td>" + (i.pass ? "通过" : "不通过") + "</td></tr>"; }).join("") + "</tbody></table>"; }
  function accRender() {
    var p = params(), a = F.check(p, "chat"), b = F.check(p, "miit");
    var cr = F.contrast(p.fg, p.bg);
    $("#swatch").style.color = /^#?[0-9a-f]{3,6}$/i.test(p.fg) ? (p.fg[0] === "#" ? p.fg : "#" + p.fg) : "";
    $("#swatch").style.background = /^#?[0-9a-f]{3,6}$/i.test(p.bg) ? (p.bg[0] === "#" ? p.bg : "#" + p.bg) : "";
    $("#swatch").style.fontSize = Math.min(p.body, 40) + "px";
    $("#crv").textContent = cr == null ? "颜色格式有误（用 #RRGGBB）" : "对比度 " + cr + ":1";
    var na = a.filter(function (i) { return !i.pass; }).length, nb = b.filter(function (i) { return !i.pass; }).length;
    $("#accOut").innerHTML = '<div class="two"><div><h4>对话目标 <small>不通过 ' + na + " 项</small></h4>" + table(a) + '<p class="src">来源：用户 Grok 对话，未独立核验</p></div><div><h4>工信部规范最低 <small>不通过 ' + nb + " 项</small></h4>" + table(b) + '<p class="src">已对照规范原文：适老版主要文字≥18dp/pt；对比度≥4.5:1（大于 18dp/pt 时≥3:1）；适老版主要组件热区≥60×60dp/pt</p></div></div>';
  }
  $("#acc").addEventListener("input", accRender);
  $("#accMd").addEventListener("click", function () { var p = params(); var t = F.toMd(p, F.check(p, "chat"), F.check(p, "miit")); var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/markdown" })); a.download = "适老验收单.md"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 300); });
  render(); accRender();
})();
