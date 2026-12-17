# 去 AI 味检查：对 report.md 与 index.html 做规则扫描，输出问题计数与样例
# 用法：python3 iterations/deai_check.py [仓库根目录]
import re, sys, json, html as H, os

D = sys.argv[1] if len(sys.argv) > 1 else "."
rep = open(os.path.join(D, "report.md"), encoding="utf-8").read()
page = open(os.path.join(D, "index.html"), encoding="utf-8").read()
issues = {}

def add(k, sample):
    issues.setdefault(k, []).append(re.sub(r"\s+", " ", sample).strip()[:90])

# 页面可见文字：去掉 script/style、去掉标了 data-deai-allow 的示例块（里面是故意列出的反例）
page_noscript = re.sub(r"<script.*?</script>|<style.*?</style>", " ", page, flags=re.S)
page_clean = re.sub(r'<(\w+)[^>]*data-deai-allow[^>]*>.*?</\1>', " ", page_noscript, flags=re.S)
page_text = re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", page_clean)))

BANNED = ["赋能", "助力", "一站式", "全方位", "无缝", "打造", "极致", "颠覆", "重塑", "深度融合", "闭环生态", "抓手", "底层逻辑", "值得注意的是", "总而言之", "综上所述", "不仅", "而且", "让我们", "在当今", "飞速发展", "至关重要", "毋庸置疑", "强大的", "轻松", "完美"]
for w in BANNED:
    for m in re.finditer(w, rep): add("报告套话:" + w, rep[max(0, m.start()-15): m.end()+15])
    for m in re.finditer(w, page_text): add("页面套话:" + w, page_text[max(0, m.start()-15): m.end()+15])
for name, text in (("报告", rep), ("页面", page_text)):
    for m in re.finditer(r"[！!]", text): add(name + "感叹号", text[max(0, m.start()-20): m.end()])
    for m in re.finditer(r"——", text): add(name + "破折号", text[max(0, m.start()-15): m.end()+15])

# 长句：只看报告正文（跳过表格、代码块、引用块）
in_code = False
for para in rep.split("\n"):
    if para.strip().startswith("```"): in_code = not in_code; continue
    if in_code or para.startswith("|") or para.startswith("<") or para.startswith(">") or para.startswith("#"): continue
    for s in re.split(r"[。；]", para):
        if len(s) > 110: add("报告长句>110字", s)

# 图片可访问性与 AI 图标注
imgs = re.findall(r"<img [^>]*>", page)
for i in imgs:
    if 'alt="' not in i or 'alt=""' in i: add("图片缺 alt", i)
for f in re.findall(r"<figure>(?:(?!</figure>).)*?<img [^>]*src=\"(media/photo-[^\"]+)\"(?:(?!</figure>).)*?<figcaption>(.*?)</figcaption>", page, re.S):
    if "AI 生成" not in f[1]: add("AI 图未标注", f[0] + " " + f[1])
if page.count("AI 生成") < 3: add("AI 图标注不足 3 处", str(page.count("AI 生成")))
if re.search(r"data:image/(jpeg|jpg|png|webp|gif);base64", page): add("页面仍有内嵌位图 base64", "data:image")

# 金额需要上下文
for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(元|万元|美元)", rep):
    ctx = rep[max(0, m.start()-60): m.end()+60]
    if not re.search(r"建议值|未独立核验|来源|自报|未核验|示例|虚构|对话|月套餐", ctx): add("金额无来源/虚构标注", ctx)

# 结构与必备声明
heads = re.findall(r"^## (\d\d)", rep, re.M)
if heads != [f"{i:02d}" for i in range(1, 14)]: add("报告 13 节顺序不对", ",".join(heads))
if "验证" not in rep.strip().split("\n## ")[-1].split("\n")[0]: add("验证不在最后一节", "")
for kw in ("虚构", "未独立核验", "推断"):
    if kw not in rep: add("报告缺声明:" + kw, kw)
if re.search(r"1[3-9]\d{9}", rep + page): add("疑似手机号", "")
if 'lang="zh-CN"' not in page: add("页面缺 lang", "html")
if page.count("<h1") != 1: add("h1 数量不为 1", str(page.count("<h1")))

out = {"total": sum(len(v) for v in issues.values()), "counts": {k: len(v) for k, v in issues.items()}, "samples": {k: v[:3] for k, v in issues.items()}}
print(json.dumps(out, ensure_ascii=False, indent=1))
sys.exit(1 if out["total"] else 0)
