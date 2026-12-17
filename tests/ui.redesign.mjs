// 本轮改版新增的交互断言：场景、状态图预览、验收刻度尺、分类标签键盘漫游、导航高亮、滚动揭示
export default async function (page) {
  const log = []; let pass = 0, fail = 0;
  const ok = (n, c) => { if (c) { pass++; log.push("ok - " + n); } else { fail++; log.push("FAIL - " + n); } };
  const st = () => page.textContent("#scrState");
  const waitState = async (name, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await st()) === name) return true; await page.waitForTimeout(120); } return false; };
  const waitFor = async (fn, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(100); } return false; };
  const scrollTo = (id) => page.evaluate((id) => { const el = document.getElementById(id); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 52, behavior: "instant" }); }, id);

  // 1. 一键场景：正常预约 2 步走到已完成
  await page.click('.sc[data-sc="normal"]');
  ok("一键场景「正常预约」走到已完成", await waitState("已完成"));
  ok("正常预约后步数为 2", (await page.textContent("#taps")) === "2");
  ok("走完后状态图仍只有一个高亮节点", (await page.$$eval("#dia .on", l => l.length)) === 1);
  // 2. 场景：时间冲突 5 步
  await page.click('.sc[data-sc="conflict"]');
  ok("一键场景「时间冲突」走到已完成", await waitState("已完成"));
  ok("时间冲突共 5 步", (await page.textContent("#taps")) === "5");
  // 3. 场景运行中被手动按钮打断
  await page.click('.sc[data-sc="undone"]');
  await page.waitForTimeout(500);
  await page.click("#reset");
  await page.waitForTimeout(1400);
  ok("运行中按「从头再来」会停掉场景", (await st()) === "待家属确认" && (await page.textContent("#taps")) === "0");

  // 4. 状态图：聚焦 timeout 节点预览走向
  await page.focus('#dia .dg-node[data-s="timeout"]');
  ok("聚焦状态图节点显示预览走向", (await page.textContent("#diaInfo")).includes("预览") && (await page.textContent("#diaInfo")).includes("再提醒一次"));
  await page.evaluate(() => document.querySelector('#dia .dg-node[data-s="timeout"]').blur());
  ok("离开节点后回到当前状态说明", !(await page.textContent("#diaInfo")).includes("预览") && (await page.textContent("#diaInfo")).includes("待家属确认"));
  ok("状态图有 22 条箭头", (await page.$$eval("#dia .dg-edge", l => l.length)) === 22);
  ok("初始状态的出边被强调", (await page.$$eval("#dia .dg-edge.out", l => l.length)) === 4);
  const diaBox = await page.$eval("#dia", e => ({ w: e.getBoundingClientRect().width, sw: e.parentElement.scrollWidth, cw: e.parentElement.clientWidth }));
  ok("桌面宽度下状态图无需横向滚动", diaBox.sw <= diaBox.cw + 1);

  // 5. 验收检查器：摘要与刻度尺
  const accText = await page.textContent("#accOut");
  ok("验收摘要显示 9/9 与 3/3", accText.includes("9/9") && accText.includes("3/3"));
  await page.fill('#acc [name=fg]', "#999999");
  await page.waitForTimeout(120);
  ok("低对比度时刻度尺给出未到底线提示", (await page.textContent("#gaugeTxt")).includes("低于"));
  const wLow = await page.$eval("#gaugeFill", e => e.style.width);
  await page.fill('#acc [name=fg]', "#000000");
  await page.waitForTimeout(120);
  const wHigh = await page.$eval("#gaugeFill", e => e.style.width);
  ok("对比度提高时刻度尺变长", parseFloat(wHigh) > parseFloat(wLow));
  ok("对比度 21:1 达到设计目标", (await page.textContent("#gaugeTxt")).includes("达到 7:1"));
  await page.fill('#acc [name=fg]', "#1a1a1a");

  // 6. Top 50 分类标签：点击筛选 + 方向键漫游
  const total = await page.$$eval("#r50 .r50-row", l => l.length);
  ok("Top 50 列表有 50 行", total === 50);
  await page.click('.tab[data-filter="icons"]');
  const iconsExpected = await page.$$eval('#r50 .r50-row[data-cat="icons"]', l => l.length);
  const iconsVisible = await page.$$eval("#r50 .r50-row:not([hidden])", l => l.length);
  ok("点击「图标」分类后只剩图标类仓库", iconsVisible === iconsExpected && iconsExpected > 0 && (await page.getAttribute('.tab[data-filter="icons"]', "aria-selected")) === "true");
  const order = await page.$$eval(".tabs .tab", l => l.map(t => t.getAttribute("data-filter")));
  const next = order[(order.indexOf("icons") + 1) % order.length];
  await page.keyboard.press("ArrowRight");
  ok("方向键切到下一个分类", (await page.getAttribute(`.tab[data-filter="${next}"]`, "aria-selected")) === "true");
  await page.keyboard.press("End");
  ok("End 跳到最后一个分类", (await page.getAttribute(".tabs .tab:last-child", "aria-selected")) === "true");
  await page.keyboard.press("Home");
  ok("Home 回到「全部」并显示 50 行", (await page.getAttribute('.tab[data-filter="all"]', "aria-selected")) === "true" && (await page.$$eval("#r50 .r50-row:not([hidden])", l => l.length)) === 50);
  ok("标签页只有一个 tabindex=0", (await page.$$eval('.tabs .tab[tabindex="0"]', l => l.length)) === 1);

  // 7. 折叠面板
  await page.click("#s03 details summary");
  ok("s03 折叠面板可展开", await page.$eval("#s03 details", d => d.open));

  // 8. 导航高亮：滚到全球标准
  await scrollTo("s06");
  ok("导航高亮当前章节（全球标准）", await waitFor(async () => (await page.getAttribute('.nav-links a[href="#s06"]', "aria-current")) === "true" && (await page.$$eval('.nav-links a[aria-current="true"]', l => l.length)) === 1));

  // 9. 滚动揭示：滚到借鉴落地后卡片进入
  await scrollTo("s08");
  ok("滚动揭示给卡片加上 .in", await waitFor(async () => (await page.$$eval("#s08 .b-card.in", l => l.length)) >= 2));

  // 10. 图片与 SVG 可读性
  ok("页面图片都有 alt", await page.$$eval("img", imgs => imgs.every(i => i.getAttribute("alt") && i.getAttribute("alt").length > 2)));
  ok("状态图有可读标题", (await page.textContent("#dia title")).length > 4);
  ok("所有表格滚动容器可聚焦", await page.$$eval(".tw", ls => ls.length > 0 && ls.every(x => x.getAttribute("tabindex") === "0")));
  return { pass, fail, log };
}
