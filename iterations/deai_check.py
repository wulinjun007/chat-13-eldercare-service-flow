# 去 AI 味检查：对生成后的 index.html 和 report.md 做规则扫描，输出问题计数和样例
import re, sys, json, html as H
D = sys.argv[1]
rep = open(D + "/report.md").read(); page = open(D + "/index.html").read()
text = re.sub(r"<[^>]+>", " ", page); text = H.unescape(text)
issues = {}
def add(k, sample):
    issues.setdefault(k, []).append(sample.strip()[:80])
BANNED = ["赋能", "助力", "一站式", "全方位", "无缝", "打造", "极致", "颠覆", "重塑", "深度融合", "闭环生态", "抓手", "底层逻辑", "值得注意的是", "总而言之", "综上所述", "不仅", "而且", "让我们", "在当今", "飞速发展", "至关重要", "毋庸置疑", "强大的", "轻松", "完美"]
for w in BANNED:
    for m in re.finditer(w, rep): add("套话:" + w, rep[max(0, m.start()-15): m.end()+15])
for m in re.finditer(r"[！!]", rep): add("感叹号", rep[max(0, m.start()-20): m.end()])
for m in re.finditer(r"——", rep): add("破折号", rep[max(0, m.start()-15): m.end()+15])
for para in re.split(r"\n", rep):
    if para.startswith("|") or para.startswith("<"): continue
    for s in re.split(r"[。；]", para):
        if len(s) > 110: add("长句>110字", s)
imgs = re.findall(r"<img [^>]*>", page)
for i in imgs:
    if 'alt="' not in i or 'alt=""' in i: add("图片缺 alt", i)
for f in re.findall(r"<figure><img src=\"assets/[^\"]+\"[^>]*><figcaption>([^<]*)</figcaption>", page):
    if "AI 生成" not in f: add("AI 图未标注", f)
if page.count("AI 生成") < 3: add("AI 图标注不足 3 处", str(page.count("AI 生成")))
for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(元|万元|美元)", rep):
    ctx = rep[max(0, m.start()-60): m.end()+60]
    if not re.search(r"建议值|未独立核验|来源|自报|未核验|示例|虚构|对话", ctx): add("金额无来源/建议值标注", ctx)
for m in re.finditer(r"\b(leverage|seamless|robust|empower|cutting-edge|delve)\b", rep, re.I): add("英文套话", m.group(0))
heads = re.findall(r"^## (\d\d)", rep, re.M)
if heads != [f"{i:02d}" for i in range(1, 11)]: add("十节顺序不对", ",".join(heads))
if rep.strip().split("\n## ")[-1].split("\n")[0].find("验证") < 0: add("验证不在最后一节", "")
if re.search(r"1[3-9]\d{9}", rep + page): add("疑似手机号", "")
out = {k: len(v) for k, v in issues.items()}
print(json.dumps({"total": sum(out.values()), "counts": out, "samples": {k: v[:3] for k, v in issues.items()}}, ensure_ascii=False, indent=1))
