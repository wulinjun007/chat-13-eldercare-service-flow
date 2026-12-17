(function () {
  "use strict";
  var F = window.FlowCore;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function speak(t) { try { if (window.speechSynthesis) { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.lang = "zh-CN"; u.rate = 0.9; speechSynthesis.speak(u); } } catch (e) {} }

  /* ------------------------------------------------------------------ 演练台 */
  var s = F.init();
  var live = $("#live");
  var runTimer = null, runningKey = null;

  function announce(t) { if (live) live.textContent = t; }

  function render() {
    var st = F.STATES[s.state];
    $("#scr").className = "screen tone-" + st.tone;
    $("#scrState").textContent = st.name;
    $("#scrCopy").textContent = st.copy;
    $("#scrSrc").textContent = st.src === "对话" ? "文案来源：用户 Grok 对话，未独立核验" : "文案：本站补写";
    var evs = F.events(s.state);
    $("#scrBtns").innerHTML = evs.length ? evs.map(function (e, i) {
      return '<button type="button" class="' + (i === 0 ? "pri" : "sec") + '" data-ev="' + e + '">' + esc(F.EVENTS[e]) + "</button>";
    }).join("") : '<p class="end">流程结束。回执：实际时间 14:00–15:00，费用 50 元（已含月套餐），请给这次服务打个分。</p>';
    $("#taps").textContent = s.taps;
    $("#tapWarn").hidden = s.taps <= 3 || s.state !== "done";
    $("#log").innerHTML = s.log.slice().reverse().map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") || "<li>还没有操作。按屏幕上的按钮走一遍流程。</li>";
    // 状态图：当前节点高亮；从当前状态出发的箭头加粗为强调色，指向当前状态的箭头次高亮
    $$("#dia .dg-node").forEach(function (n) { n.classList.toggle("on", n.getAttribute("data-s") === s.state); });
    $$("#dia .dg-edge").forEach(function (e) {
      var out = e.getAttribute("data-from") === s.state;
      var inc = e.getAttribute("data-to") === s.state;
      e.classList.toggle("out", out);
      e.classList.toggle("in", !out && inc);
      e.setAttribute("marker-end", out ? "url(#arrOn)" : "url(#arr)");
    });
    $$("#dia .dg-label").forEach(function (l) { l.classList.toggle("hot", l.getAttribute("data-from") === s.state); });
    showDiaInfo(s.state, false);
  }

  function showDiaInfo(stateKey, preview) {
    var box = $("#diaInfo"); if (!box) return;
    var st = F.STATES[stateKey], evs = F.events(stateKey);
    var list = evs.length ? '<ul>' + evs.map(function (e) {
      var to = F.T[stateKey][e]; var toName = to === "@prev" ? "进入前的状态" : F.STATES[to].name;
      return "<li><strong>" + esc(F.EVENTS[e]) + "</strong> → " + esc(toName) + "</li>";
    }).join("") + "</ul>" : "<p>没有可用操作，流程在这里结束。</p>";
    box.innerHTML = (preview ? '<span class="chip chip-accent" style="margin-right:8px">预览</span>' : "") + "<b>" + esc(st.name) + "</b>　" + esc(st.copy) + list;
  }

  function stopRun() {
    if (runTimer) { clearTimeout(runTimer); runTimer = null; }
    runningKey = null;
    $$(".sc").forEach(function (b) { b.classList.toggle("running", false); });
  }

  function runScenario(btn) {
    var key = btn.getAttribute("data-sc");
    var sc = F.SCENARIOS.filter(function (x) { return x.key === key; })[0];
    if (!sc) return;
    stopRun();
    s = F.init(); render();
    if (reduceMotion) {
      sc.events.forEach(function (ev) { s = F.step(s, ev); });
      render(); announce("场景「" + sc.name + "」已走完，共 " + sc.events.length + " 步，当前状态：" + F.STATES[s.state].name);
      return;
    }
    runningKey = key; btn.classList.add("running");
    announce("开始场景：" + sc.name);
    var i = 0;
    var tick = function () {
      if (runningKey !== key) return;
      if (i >= sc.events.length) {
        stopRun();
        announce("场景「" + sc.name + "」已走完，共 " + sc.events.length + " 步，当前状态：" + F.STATES[s.state].name);
        return;
      }
      s = F.step(s, sc.events[i]); i += 1; render();
      announce("第 " + i + " 步：" + F.EVENTS[sc.events[i - 1]] + "，" + F.STATES[s.state].name);
      if ($("#voice").checked) speak(F.STATES[s.state].name + "。" + F.STATES[s.state].copy);
      runTimer = setTimeout(tick, 760);
    };
    runTimer = setTimeout(tick, 320);
  }

  $("#scrBtns").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-ev]"); if (!b) return;
    stopRun();
    s = F.step(s, b.dataset.ev); render();
    if ($("#voice").checked) speak(F.STATES[s.state].name + "。" + F.STATES[s.state].copy);
  });
  $("#staffBtn").addEventListener("click", function () {
    stopRun();
    s = { state: s.state, prev: s.prev, taps: s.taps, log: s.log.concat(["在「" + F.STATES[s.state].name + "」时请工作人员联系（状态不变）"]) };
    $("#staffMsg").textContent = "已通知前台，工作人员会打电话给您（演示，不会真的发出）。";
    render();
  });
  $("#reset").addEventListener("click", function () { stopRun(); s = F.init(); $("#staffMsg").textContent = "有不明白的，随时按上面的按钮，或拨打前台电话（虚构）"; render(); });
  $("#say").addEventListener("click", function () { var st = F.STATES[s.state]; speak(st.name + "。" + st.copy); });
  $$(".sc").forEach(function (b) { b.addEventListener("click", function () { runScenario(b); }); });
  // 状态图节点：悬停/聚焦预览该状态的走向
  $$("#dia .dg-node").forEach(function (n) {
    var k = n.getAttribute("data-s");
    n.addEventListener("mouseenter", function () { showDiaInfo(k, true); });
    n.addEventListener("focus", function () { showDiaInfo(k, true); });
    n.addEventListener("mouseleave", function () { showDiaInfo(s.state, false); });
    n.addEventListener("blur", function () { showDiaInfo(s.state, false); });
    n.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showDiaInfo(k, true); } });
  });

  /* ------------------------------------------------------------ 验收检查器 */
  function params() {
    var f = $("#acc").elements;
    return { body: +f.body.value, title: +f.title.value, fg: f.fg.value.trim(), bg: f.bg.value.trim(), hit: +f.hit.value, steps: +f.steps.value, voice: f.voice.checked, fee: f.fee.checked, receipt: f.receipt.checked, copy: f.copy.value };
  }
  function table(items) {
    return '<div class="tw" tabindex="0"><table><thead><tr><th>项目</th><th>要求</th><th>实测</th><th>结果</th></tr></thead><tbody>' + items.map(function (i) {
      return '<tr class="' + (i.pass ? "p" : "f") + '"><td>' + esc(i.name) + "</td><td>" + esc(i.need) + "</td><td>" + esc(i.val) + "</td><td>" + (i.pass ? "通过" : "不通过") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  }
  function pill(label, items) {
    var bad = items.filter(function (i) { return !i.pass; }).length;
    var total = items.length;
    return '<div class="acc-pill ' + (bad ? "fail" : "pass") + '"><b>' + (total - bad) + "/" + total + '</b><span>' + esc(label) + " · " + (bad ? "有项目未通过" : "全部通过") + " · 不通过 " + bad + " 项</span></div>";
  }
  function accRender() {
    var p = params(), a = F.check(p, "chat"), b = F.check(p, "miit");
    var cr = F.contrast(p.fg, p.bg);
    var okColor = /^#?[0-9a-f]{3,6}$/i.test(p.fg) || /^#?[0-9a-f]{3,6}$/i.test(p.bg);
    $("#swatch").style.color = /^#?[0-9a-f]{3,6}$/i.test(p.fg) ? (p.fg[0] === "#" ? p.fg : "#" + p.fg) : "";
    $("#swatch").style.background = /^#?[0-9a-f]{3,6}$/i.test(p.bg) ? (p.bg[0] === "#" ? p.bg : "#" + p.bg) : "";
    $("#swatch").style.fontSize = Math.min(p.body, 40) + "px";
    $("#crv").textContent = cr == null ? "颜色格式有误（用 #RRGGBB）" : "对比度 " + cr + ":1";
    var fill = $("#gaugeFill"), txt = $("#gaugeTxt");
    if (fill) {
      var pct = cr == null ? 0 : Math.max(0, Math.min(1, cr / 21)) * 100;
      fill.style.width = pct + "%";
      fill.style.background = cr == null ? "" : (cr >= 7 ? "var(--s-ok)" : cr >= 4.5 ? "var(--s-warn)" : "var(--s-bad)");
      if (txt) txt.textContent = cr == null ? "—" : (cr >= 7 ? "达到 7:1 设计目标" : cr >= 4.5 ? "达到 4.5:1 规范底线，未到 7:1 目标" : "低于 4.5:1 规范底线");
    }
    var na = a.filter(function (i) { return !i.pass; }).length, nb = b.filter(function (i) { return !i.pass; }).length;
    $("#accOut").innerHTML = '<div class="acc-summary">' + pill("对话目标", a) + pill("工信部规范最低", b) + "</div>" +
      '<div class="two"><div><h4>对话目标 <small' + (na ? "" : ' class="ok"') + '>不通过 ' + na + ' 项</small></h4>' + table(a) + '<p class="src">来源：用户 Grok 对话，未独立核验</p></div><div><h4>工信部规范最低 <small' + (nb ? "" : ' class="ok"') + '>不通过 ' + nb + ' 项</small></h4>' + table(b) + '<p class="src">已对照规范原文：适老版主要文字≥18dp/pt；对比度≥4.5:1（大于 18dp/pt 时≥3:1）；适老版主要组件热区≥60×60dp/pt</p></div></div>';
  }
  $("#acc").addEventListener("input", accRender);
  $("#accMd").addEventListener("click", function () {
    var p = params(); var t = F.toMd(p, F.check(p, "chat"), F.check(p, "miit"));
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/markdown" })); a.download = "适老验收单.md"; a.textContent = "下载验收单"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 300);
  });

  /* ------------------------------------------------------- Top 50 分类标签（roving tabindex） */
  var tabs = $$(".tab");
  var rows50 = $$("#r50 .r50-row");
  var count50 = $("#r50count"), empty50 = $("#r50empty");
  function selectTab(tab, focus) {
    tabs.forEach(function (t) { var on = t === tab; t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1; });
    var cat = tab.getAttribute("data-filter"), shown = 0;
    rows50.forEach(function (r) { var ok = cat === "all" || r.getAttribute("data-cat") === cat; r.hidden = !ok; if (ok) shown += 1; });
    if (count50) count50.textContent = cat === "all" ? "显示全部 " + shown + " 个" : "显示 " + shown + " 个（共 " + rows50.length + " 个）";
    if (empty50) empty50.hidden = shown !== 0;
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab, false); });
    tab.addEventListener("keydown", function (e) {
      var k = e.key, n = null;
      if (k === "ArrowRight" || k === "ArrowDown") n = tabs[(i + 1) % tabs.length];
      else if (k === "ArrowLeft" || k === "ArrowUp") n = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (k === "Home") n = tabs[0]; else if (k === "End") n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); selectTab(n, true); }
    });
  });

  /* ----------------------------------------------------------- 滚动揭示与数字滚动 */
  if ("IntersectionObserver" in window && !reduceMotion) {
    $$(".reveal, .reveal-scale").forEach(function (el) {
      if (el.style.getPropertyValue("--d")) return;
      var sibs = $$(".reveal, .reveal-scale", el.parentNode).filter(function (x) { return x.parentNode === el.parentNode; });
      var i = sibs.indexOf(el);
      if (i > 0) el.style.setProperty("--d", Math.min(i, 6) * 70);
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal, .reveal-scale").forEach(function (el) { io.observe(el); });

    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return; cio.unobserve(en.target);
        var el = en.target, target = +el.getAttribute("data-count"), t0 = null, dur = 900;
        function frame(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur); var e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(target * e)); if (k < 1) requestAnimationFrame(frame); }
        requestAnimationFrame(frame);
      });
    }, { threshold: 0.5 });
    $$("[data-count]").forEach(function (el) { cio.observe(el); });
  }

  /* ----------------------------------------------------------- 导航高亮与进度条 */
  var navLinks = $$(".nav-links a");
  var sections = navLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
  function setCurrent(id) {
    navLinks.forEach(function (a) {
      var on = a.getAttribute("href") === "#" + id;
      if (on) { a.setAttribute("aria-current", "true"); var box = a.parentNode; if (box.scrollWidth > box.clientWidth) { var left = a.offsetLeft - box.clientWidth / 2 + a.offsetWidth / 2; box.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? "auto" : "smooth" }); } }
      else a.removeAttribute("aria-current");
    });
  }
  if ("IntersectionObserver" in window && sections.length) {
    var visible = {};
    var nio = new IntersectionObserver(function (entries) { entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; }); var cur = null; sections.forEach(function (sec) { if (visible[sec.id]) cur = cur || sec.id; }); if (cur) setCurrent(cur); }, { rootMargin: "-40% 0px -55% 0px", threshold: 0 });
    sections.forEach(function (sec) { nio.observe(sec); });
  }
  var prog = $("#progFill"), ticking = false;
  function onScroll() { if (ticking) return; ticking = true; requestAnimationFrame(function () { var h = document.documentElement.scrollHeight - window.innerHeight; var k = h > 0 ? window.scrollY / h : 0; if (prog) prog.style.transform = "scaleX(" + Math.max(0, Math.min(1, k)) + ")"; ticking = false; }); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  render(); accRender();
})();
