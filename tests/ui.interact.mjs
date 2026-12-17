export default async function (page) {
  const log = []; let pass = 0, fail = 0;
  const ok = (n, c) => { if (c) { pass++; log.push("ok - " + n); } else { fail++; log.push("FAIL - " + n); } };
  const st = () => page.textContent("#scrState");
  ok("初始状态为待家属确认", (await st()) === "待家属确认");
  ok("状态图高亮当前状态", (await page.$$eval("#dia .on", l => l.length)) === 1);
  await page.click('#scrBtns button[data-ev="expire"]'); ok("模拟超时", (await st()) === "授权超时");
  await page.click('#scrBtns button[data-ev="remind"]'); await page.click('#scrBtns button[data-ev="approve"]'); ok("提醒后同意 → 已确认", (await st()) === "已确认");
  await page.click('#scrBtns button[data-ev="reschedule"]'); await page.click('#scrBtns button[data-ev="pickBusy"]'); ok("改期撞车", (await st()) === "时间冲突");
  await page.click('#scrBtns button[data-ev="keepOld"]'); await page.click('#scrBtns button[data-ev="finish"]');
  ok("走完显示回执", (await page.textContent("#scrBtns")).includes("回执"));
  ok("超过 3 步给出提示", await page.isVisible("#tapWarn"));
  ok("操作记录有 7 条", (await page.$$eval("#log li", l => l.length)) === 7);
  await page.click("#staffBtn"); ok("联系工作人员不改状态、写记录", (await page.textContent("#staffMsg")).includes("已通知") && (await page.textContent("#log")).includes("请工作人员联系"));
  await page.click("#reset"); ok("从头再来", (await st()) === "待家属确认" && (await page.textContent("#taps")) === "0");
  const btnH = await page.$eval("#scrBtns button", b => b.getBoundingClientRect().height); ok("屏内按钮高度≥60px", btnH >= 60);
  const fs = await page.$eval("#scrCopy", e => parseFloat(getComputedStyle(e).fontSize)); ok("屏内文案字号≥24px", fs >= 24);
  ok("默认验收全通过", !(await page.textContent("#accOut")).includes("不通过 1") && (await page.textContent("#accOut")).includes("不通过 0"));
  await page.fill('#acc [name=body]', "20"); ok("正文改 20：对话目标出现不通过", (await page.textContent("#accOut")).includes("不通过 1"));
  await page.fill('#acc [name=fg]', "#999999"); ok("对比度实时计算", (await page.textContent("#crv")).includes(":1"));
  await page.fill('#acc [name=copy]', "提醒您按时服药"); ok("医疗词被标出", (await page.textContent("#accOut")).includes("服药"));
  await page.fill('#acc [name=fg]', "red"); ok("颜色格式错误有提示", (await page.textContent("#crv")).includes("格式有误"));
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#accMd")]);
  ok("验收单可下载", (await dl.suggestedFilename()).endsWith(".md"));
  return { pass, fail, log };
}
