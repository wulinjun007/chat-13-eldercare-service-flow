#!/usr/bin/env python3
"""把核验数据渲染进 index.html 与 media/*.svg，并写出 design-tokens.json。

用法：python3 tools/build_site.py   （在仓库根目录执行，无第三方依赖）
数据来源：trials/design-repos.json、trials/eldercare-repos.json（GitHub API 读数）。
index.html 里以 <!--GEN:NAME--> ... <!--/GEN:NAME--> 包住的片段会被整体替换，脚本可重复运行。
"""
import json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def P(*a): return os.path.join(ROOT, *a)
def read(p): return open(P(p), encoding="utf-8").read()
def write(p, s): open(P(p), "w", encoding="utf-8").write(s)

def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;"))

def fmt(n): return f"{int(n):,}"

# ----------------------------------------------------------------------------- 数据
DR = json.loads(read("trials/design-repos.json"))
ER = json.loads(read("trials/eldercare-repos.json"))
TOP50 = DR["top50"]; OTHERS = DR["others"]; REPOS10 = ER["repos"]
CATS = [("all", "全部"), ("system", "设计系统"), ("components", "组件库"), ("tokens", "样式底座"), ("icons", "图标"), ("motion", "动效"), ("viz", "可视化"), ("tooling", "设计工具")]
CAT_ZH = dict(CATS)

# ----------------------------------------------------------------------------- design-tokens.json（DTCG 2025.10 格式）
def color(v, d): return {"$type": "color", "$value": v, "$description": d}
tokens = {
    "$schema": "https://www.designtokens.org/schemas/2025.10/format.json",
    "$description": "对话 13 站点的设计令牌。颜色对比度经 scripts 验算（正文≥4.5:1）；动效时长取自 Carbon Design System motion tokens；缓动曲线取自 Material Design 3；命名沿用 shadcn/ui 语义变量约定。",
    "color": {
        "light": {
            "background": color("#ffffff", "画布 1"), "background-2": color("#f5f5f7", "画布 2（便当格底色）"),
            "foreground": color("#1d1d1f", "正文 16.83:1"), "muted-foreground": color("#6e6e73", "次级文字：白底 5.07:1，灰底 4.66:1"),
            "link": color("#0066cc", "链接/强调文字：白底 5.57:1"), "border": color("rgba(0,0,0,.12)", "发丝线（装饰）"),
            "ok": color("#1d7a3f", "通过/正常：灰底 4.94:1"), "warn": color("#9a6200", "等待/注意：灰底 4.68:1"), "bad": color("#b3261e", "失败/异常：灰底 6.00:1")
        },
        "dark": {
            "background": color("#000000", "画布 1"), "background-2": color("#1d1d1f", "画布 2"), "tile": color("#1d1d1f", "便当格底色"), "tile-2": color("#2c2c2e", "次级格子"),
            "foreground": color("#f5f5f7", "正文 19.29:1（黑底）/ 15.46:1（格底）"), "muted-foreground": color("#a1a1a6", "次级文字 8.16:1 / 6.54:1 / 5.42:1"),
            "link": color("#2997ff", "链接 6.96:1 / 5.58:1 / 4.62:1"), "border": color("rgba(255,255,255,.16)", "发丝线（装饰）"),
            "ok": color("#30d158", "正常 8.32:1"), "warn": color("#ffd60a", "等待 11.92:1"), "bad": color("#ff453a", "异常 4.94:1")
        },
        "accent": {"default": color("#0071e3", "主按钮（白字 4.70:1）"), "hover": color("#0066cc", "悬停（白字 5.57:1）"), "focus-light": color("#0066cc", "浅色画布焦点环 5.57:1"), "focus-dark": color("#2997ff", "深色画布焦点环 6.96:1")}
    },
    "duration": {
        "fast-01": {"$type": "duration", "$value": {"value": 70, "unit": "ms"}, "$description": "Carbon duration-fast-01：按压反馈"},
        "fast-02": {"$type": "duration", "$value": {"value": 110, "unit": "ms"}, "$description": "Carbon duration-fast-02：按钮按下缩放"},
        "moderate-01": {"$type": "duration", "$value": {"value": 150, "unit": "ms"}, "$description": "Carbon duration-moderate-01：悬停、标签切换"},
        "moderate-02": {"$type": "duration", "$value": {"value": 240, "unit": "ms"}, "$description": "Carbon duration-moderate-02：状态图高亮、折叠箭头"},
        "slow-01": {"$type": "duration", "$value": {"value": 400, "unit": "ms"}, "$description": "Carbon duration-slow-01：卡片缩放揭示"},
        "slow-02": {"$type": "duration", "$value": {"value": 700, "unit": "ms"}, "$description": "Carbon duration-slow-02：滚动揭示、场景步进间隔"}
    },
    "cubicBezier": {
        "standard": {"$type": "cubicBezier", "$value": [0.2, 0, 0, 1], "$description": "Material 3 easing-standard"},
        "emphasized-decelerate": {"$type": "cubicBezier", "$value": [0.05, 0.7, 0.1, 1], "$description": "Material 3 easing-emphasized-decelerate：元素入场"},
        "emphasized-accelerate": {"$type": "cubicBezier", "$value": [0.3, 0, 0.8, 0.15], "$description": "Material 3 easing-emphasized-accelerate：元素退场"}
    },
    "dimension": {
        "radius-sm": {"$type": "dimension", "$value": {"value": 12, "unit": "px"}},
        "radius-md": {"$type": "dimension", "$value": {"value": 20, "unit": "px"}},
        "radius-lg": {"$type": "dimension", "$value": {"value": 28, "unit": "px"}},
        "focus-width": {"$type": "dimension", "$value": {"value": 4, "unit": "px"}, "$description": "NHS.UK Frontend 焦点环宽度"},
        "touch-target-min": {"$type": "dimension", "$value": {"value": 60, "unit": "px"}, "$description": "工信部适老版主要组件热区下限（60×60dp/pt）"}
    },
    "typography": {
        "font-sans": {"$type": "fontFamily", "$value": ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "sans-serif"]},
        "body": {"$type": "typography", "$value": {"fontFamily": "{typography.font-sans}", "fontSize": {"value": 19, "unit": "px"}, "lineHeight": 1.65}},
        "phone-copy": {"$type": "typography", "$value": {"fontFamily": "{typography.font-sans}", "fontSize": {"value": 24, "unit": "px"}, "lineHeight": 1.5}, "$description": "手机原型正文：达到对话目标 ≥24pt"}
    }
}
write("design-tokens.json", json.dumps(tokens, ensure_ascii=False, indent=1))

# ----------------------------------------------------------------------------- 10 张评分卡 SVG
SEG = {"fit": "#2997ff", "coop": "#30d158", "track": "#ffd60a", "maint": "#a1a1a6"}
BADGE = {"实测通过": "#30d158", "实测受限": "#ffd60a", "源码或文档可见": "#a1a1a6"}
def score_card(r, idx):
    name = r["full_name"]; n = len(name)
    fs = 17 if n <= 20 else (15 if n <= 26 else 13.5)
    use = r["use_zh"]; use = use if len(use) <= 24 else use[:23] + "…"
    stars = fmt(r["stars"]); lic = r["license"] if len(r["license"]) <= 12 else r["license"][:11] + "…"
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280" width="360" height="280" role="img" aria-label="%s 评分卡：总分 %d，适配 %d，协同 %d，追踪恢复 %d，维护许可 %d，%s">' % (esc(name), r["total"], r["fit"], r["coop"], r["track"], r["maint"], esc(r["badge"]))]
    s.append('<rect width="360" height="280" rx="22" fill="#1d1d1f"/>')
    s.append('<text x="20" y="34" font-size="13" font-weight="700" fill="#86868b" font-family="Menlo,Consolas,monospace">#%02d</text>' % idx)
    s.append('<text x="340" y="34" font-size="12.5" font-weight="700" fill="%s" text-anchor="end" font-family="-apple-system,PingFang SC,sans-serif">%s</text>' % (BADGE.get(r["badge"], "#a1a1a6"), esc(r["badge"])))
    s.append('<text x="20" y="62" font-size="%s" font-weight="700" fill="#f5f5f7" font-family="-apple-system,SF Pro Text,Helvetica Neue,PingFang SC,sans-serif">%s</text>' % (fs, esc(name)))
    s.append('<text x="20" y="84" font-size="12.5" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">%s</text>' % esc(use))
    rows = [("适配", r["fit"], "fit"), ("协同", r["coop"], "coop"), ("追踪恢复", r["track"], "track"), ("维护许可", r["maint"], "maint")]
    for i, (lab, val, key) in enumerate(rows):
        y = 130 + i * 23
        w = 196 * max(0, min(1, val / 40.0))
        s.append('<text x="20" y="%d" font-size="12.5" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">%s</text>' % (y, lab))
        s.append('<rect x="96" y="%d" width="196" height="8" rx="4" fill="#3a3a3c"/>' % (y - 9))
        s.append('<rect x="96" y="%d" width="%.1f" height="8" rx="4" fill="%s"/>' % (y - 9, max(w, 4), SEG[key]))
        s.append('<text x="340" y="%d" font-size="12.5" font-weight="600" fill="#f5f5f7" text-anchor="end" font-family="-apple-system,PingFang SC,sans-serif">%d</text>' % (y, val))
    s.append('<line x1="20" y1="216" x2="340" y2="216" stroke="#3a3a3c" stroke-width="1"/>')
    s.append('<text x="20" y="242" font-size="13" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">★ %s</text>' % stars)
    s.append('<text x="20" y="262" font-size="12" fill="#86868b" font-family="-apple-system,PingFang SC,sans-serif">%s</text>' % esc(lic))
    s.append('<text x="340" y="232" font-size="12" fill="#a1a1a6" text-anchor="end" font-family="-apple-system,PingFang SC,sans-serif">总分</text>')
    s.append('<text x="340" y="268" font-size="42" font-weight="700" fill="#f5f5f7" text-anchor="end" font-family="-apple-system,SF Pro Display,Helvetica Neue,sans-serif">%d</text>' % r["total"])
    s.append("</svg>")
    return "".join(s)

for i, r in enumerate(REPOS10, 1):
    write(f"media/repo-{i:02d}.svg", score_card(r, i))

# ----------------------------------------------------------------------------- 三分支图 SVG
def branch_svg():
    s = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 320" width="900" height="320" role="img" aria-label="家属授权的三条走向：正常、超时、人工退回">']
    s.append('<rect width="900" height="320" rx="26" fill="#f5f5f7"/>')
    s.append('<text x="30" y="42" font-size="20" font-weight="700" fill="#1d1d1f" font-family="-apple-system,PingFang SC,sans-serif">家属授权：三条走向</text>')
    s.append('<text x="870" y="42" font-size="13" fill="#6e6e73" text-anchor="end" font-family="-apple-system,PingFang SC,sans-serif">起点：老人发起预约 · 每一步都能回到「待家属确认」或「已确认」</text>')
    lanes = [
        (108, "#1d7a3f", "正常", [("通知家属", "pending → confirmed"), ("家属同意", "approve"), ("到点服务 + 回执", "finish")]),
        (190, "#9a6200", "超时", [("24 小时没回复", "expire"), ("再提醒一次", "remind"), ("回到待家属确认", "pending")]),
        (272, "#0066cc", "人工退回", [("家属未同意", "reject"), ("说明原因，给老人选择", "rejected"), ("改期 / 找工作人员", "reschedule · staff")]),
    ]
    sx, sy = 66, 190
    s.append('<circle cx="%d" cy="%d" r="10" fill="#1d1d1f"/>' % (sx, sy))
    s.append('<text x="%d" y="%d" font-size="13" font-weight="600" fill="#1d1d1f" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">老人</text>' % (sx, sy + 30))
    s.append('<text x="%d" y="%d" font-size="13" font-weight="600" fill="#1d1d1f" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">发起</text>' % (sx, sy + 47))
    for ly, col, name, steps in lanes:
        s.append('<path d="M%d %d C 130 %d 100 %d 150 %d" stroke="%s" stroke-width="3" fill="none" stroke-linecap="round"/>' % (sx + 10, sy, sy, ly, ly, col))
        cx = 240
        s.append('<text x="150" y="%d" font-size="15" font-weight="700" fill="%s" font-family="-apple-system,PingFang SC,sans-serif">%s</text>' % (ly - 18, col, name))
        prev_right = None
        for i, (label, code) in enumerate(steps):
            w = max(len(label) * 14.5 + 36, 128)
            x0 = cx
            if i > 0:
                s.append('<path d="M%d %d H%d" stroke="%s" stroke-width="2.5" fill="none" marker-end="url(#ba%s)"/>' % (prev_right, ly, x0 - 6, col, col[1:]))
            prev_right = x0 + w
            s.append('<rect x="%d" y="%d" width="%d" height="46" rx="14" fill="#ffffff" stroke="%s" stroke-width="1.5"/>' % (x0, ly - 23, w, col))
            s.append('<text x="%d" y="%d" font-size="14.5" font-weight="600" fill="#1d1d1f" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">%s</text>' % (x0 + w // 2, ly + 5, esc(label)))
            cx = x0 + w + 34
    s.append('<defs>')
    for _, col, _, _ in lanes:
        s.append('<marker id="ba%s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="%s"/></marker>' % (col[1:], col))
    s.append('</defs></svg>')
    return "".join(s)
write("media/branch.svg", branch_svg())

# ----------------------------------------------------------------------------- 状态图 SVG（#dia）
def diagram_svg():
    nodes = [
        ("pending", "待家属确认", 56, 40, 180, 56), ("confirmed", "已确认", 390, 40, 180, 56), ("done", "已完成", 740, 40, 176, 56),
        ("rejected", "家属未同意", 36, 188, 160, 52), ("feeAsk", "费用疑问", 232, 188, 140, 52), ("undone", "服务未完成", 740, 188, 176, 52),
        ("timeout", "授权超时", 36, 346, 160, 52), ("resched", "改期中", 390, 346, 180, 52), ("reschFail", "改期失败", 740, 346, 176, 52),
        ("conflict", "时间冲突", 390, 500, 180, 52),
    ]
    edges = [
        ("approve", "pending", "confirmed", "M236 58 H386"),
        ("finish", "confirmed", "done", "M570 58 H736"),
        ("reject", "pending", "rejected", "M168 96 V186"),
        ("staff", "rejected", "pending", "M78 188 V98"),
        ("expire", "pending", "timeout", "M56 60 H20 Q8 60 8 72 V348 Q8 360 20 360 H32"),
        ("remind", "timeout", "pending", "M36 384 H32 Q26 384 26 378 V90 Q26 84 32 84 H52"),
        ("pickFree", "resched", "pending", "M390 356 H387 Q381 356 381 350 V178 Q381 166 369 166 H124 Q112 166 112 154 V98"),
        ("pickBusy", "resched", "conflict", "M440 398 V498"),
        ("reschError", "resched", "reschFail", "M570 364 H736"),
        ("keepOld", "reschFail", "confirmed", "M916 372 H924 Q934 372 934 362 V124 Q934 112 922 112 H572 Q560 112 560 104 V98"),
        ("reschedule", "reschFail", "resched", "M740 384 H574"),
        ("fail", "confirmed", "undone", "M540 96 V118 Q540 130 552 130 H816 Q828 130 828 142 V186"),
        ("keepOld", "conflict", "confirmed", "M570 518 H640 Q650 518 650 508 V170 Q650 158 638 158 H442 Q430 158 430 146 V98"),
        ("pickFree", "conflict", "pending", "M390 534 H224 Q214 534 214 524 V98"),
        ("reschedule", "resched", "pending", "M390 388 H318 Q312 388 312 382 V258 Q312 252 306 252 H116 Q110 252 110 246 V242"),
        ("reschedule", "undone", "resched", "M828 240 V280 Q828 292 816 292 H552 Q540 292 540 304 V344"),
        ("reschedule", "confirmed", "resched", "M480 96 V344"),
        ("reschedule", "rejected", "resched", "M110 240 V246 Q110 252 116 252 H306 Q312 252 312 258 V382 Q312 388 318 388 H386"),
        ("askFee", "pending", "feeAsk", "M236 92 C 270 92 300 130 300 186"),
        ("back", "feeAsk", "pending", "M260 188 C 260 128 236 116 236 78"),
        ("askFee", "confirmed", "feeAsk", "M390 74 C 360 74 340 126 340 186"),
        ("back", "feeAsk", "confirmed", "M352 188 C 352 124 390 116 390 88"),
    ]
    labels = [
        ("approve", "pending", 307, 50, "middle", "家属同意"),
        ("finish", "confirmed", 655, 50, "middle", "服务完成"),
        ("reject", "pending", 174, 146, "start", "家属拒绝"),
        ("staff", "rejected", 84, 126, "start", "联系工作人员"),
        ("expire", "pending", 44, 292, "start", "24 小时没回复"),
        ("remind", "timeout", 44, 318, "start", "再提醒一次"),
        ("askFee", "pending", 294, 162, "start", "问费用"),
        ("pickFree", "conflict", 222, 468, "start", "选空闲时段"),
        ("pickBusy", "resched", 448, 452, "start", "选已被占的时段"),
        ("keepOld", "conflict", 560, 180, "start", "保留原时间"),
        ("reschError", "resched", 615, 352, "start", "改期提交失败"),
        ("reschedule", "reschFail", 628, 416, "start", "重新改期"),
        ("fail", "confirmed", 662, 162, "start", "服务没做完"),
        ("reschedule", "confirmed", 488, 310, "start", "申请改期"),
        ("reschedule", "undone", 660, 284, "start", "申请改期"),
        ("keepOld", "reschFail", 764, 104, "start", "保留原时间"),
        ("reschedule", "rejected", 322, 304, "start", "申请改期"),
    ]
    o = []
    for ev, fr, to, d in edges:
        o.append(f'<path class="dg-edge" data-ev="{ev}" data-from="{fr}" data-to="{to}" d="{d}" marker-end="url(#arr)"/>')
    for ev, fr, x, y, anchor, text in labels:
        o.append(f'<text class="dg-label" data-from="{fr}" x="{x}" y="{y}" text-anchor="{anchor}">{esc(text)}</text>')
    for k, name, x, y, w, h in nodes:
        o.append(f'<g class="dg-node" data-s="{k}" tabindex="0" role="button" aria-label="{esc(name)}"><title>{esc(name)}</title><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16"/><text x="{x + w // 2}" y="{y + h // 2 + 5}" text-anchor="middle">{esc(name)}</text></g>')
    return "".join(o)

# ----------------------------------------------------------------------------- 标准对照阶梯图（s06，深色）
def ladder_svg():
    W = 900
    lanes = [
        ("正文字号", "主要文字下限 · pt", 32, [0, 8, 16, 24, 32], "", [
            ("工信部 适老版主要文字", 18, "#2997ff", "18"),
            ("对话目标（未独立核验）", 24, "#ffd60a", "24"),
        ]),
        ("对比度", "正文文字与背景 · :1", 21, [0, 7, 14, 21], "", [
            ("工信部 / WCAG 2.2 AA（1.4.3）", 4.5, "#2997ff", "4.5"),
            ("WCAG 2.2 AAA（1.4.6）/ 对话目标", 7, "#ffd60a", "7"),
        ]),
        ("触控目标", "主要组件热区 · px / dp / pt", 80, [0, 20, 40, 60, 80], "", [
            ("WCAG 2.2 AA（2.5.8）", 24, "#2997ff", "24"),
            ("工信部 适老版主要组件", 60, "#2997ff", "60"),
            ("对话目标（未独立核验）", 60, "#ffd60a", "60"),
        ]),
    ]
    x0, x1 = 150, 860
    ROW = 42
    def X(v, mx): return x0 + (v / mx) * (x1 - x0)
    head_h, tick_h, gap = 50, 26, 30
    total = 70 + sum(head_h + len(l[5]) * ROW + tick_h + gap for l in lanes)
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {total}" width="{W}" height="{total}" role="img" aria-label="三把尺子：正文字号下限、对比度、触控目标在工信部规范、WCAG 2.2 与对话目标之间的对照">']
    parts.append(f'<rect width="{W}" height="{total}" rx="24" fill="#1d1d1f"/>')
    # legend
    parts.append('<rect x="30" y="24" width="14" height="14" rx="4" fill="#2997ff"/><text x="52" y="36" font-size="13.5" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">各地规范 / 国际标准的最低值</text>')
    parts.append('<rect x="290" y="24" width="14" height="14" rx="4" fill="#ffd60a"/><text x="312" y="36" font-size="13.5" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">本站对话目标（来源：用户 Grok 对话，未独立核验）</text>')
    y = 78
    for title, sub, mx, ticks, _, rows in lanes:
        parts.append(f'<text x="30" y="{y}" font-size="18" font-weight="700" fill="#f5f5f7" font-family="-apple-system,PingFang SC,sans-serif">{title}</text>')
        parts.append(f'<text x="30" y="{y + 20}" font-size="12.5" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">{sub}</text>')
        ry = y + head_h + 6
        for lab, val, col, vtxt in rows:
            bw = max(10, X(val, mx) - x0)
            parts.append(f'<text x="{x0}" y="{ry - 10}" font-size="13" fill="#a1a1a6" font-family="-apple-system,PingFang SC,sans-serif">{esc(lab)}</text>')
            parts.append(f'<rect x="{x0}" y="{ry}" width="{x1 - x0}" height="14" rx="7" fill="#2c2c2e"/>')
            parts.append(f'<rect x="{x0}" y="{ry}" width="{bw:.1f}" height="14" rx="7" fill="{col}"/>')
            parts.append(f'<text x="{x0 + bw + 10:.1f}" y="{ry + 12}" font-size="13.5" font-weight="700" fill="#f5f5f7" font-family="-apple-system,PingFang SC,sans-serif">{vtxt}</text>')
            ry += ROW
        ry -= 16  # 退回最后一行底部
        ry += 14
        for t in ticks:
            tx = X(t, mx)
            parts.append(f'<line x1="{tx:.1f}" y1="{ry - 2}" x2="{tx:.1f}" y2="{ry + 5}" stroke="#48484a" stroke-width="1.2"/>')
            parts.append(f'<text x="{tx:.1f}" y="{ry + 20}" font-size="12" fill="#86868b" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif">{("%g" % t)}</text>')
        y = ry + 20 + gap
    parts.append('</svg>')
    return "".join(parts)

# ----------------------------------------------------------------------------- HTML 片段
def gen_eldercare():
    out = []
    out.append('<div class="lb-legend" aria-hidden="true"><span><i class="seg-fit"></i>适配</span><span><i class="seg-coop"></i>协同</span><span><i class="seg-track"></i>追踪恢复</span><span><i class="seg-maint"></i>维护许可</span><span style="margin-left:auto">条形总长 = 总分（满分 100）· 分数为 2026-12-17 口径，属于推断</span></div>')
    out.append('<ol class="lb" aria-label="10 个适老预约相关仓库总分排行">')
    for r in REPOS10:
        top = " top" if r["rank"] <= 3 else ""
        badge_cls = "chip-ok" if r["badge"] == "实测通过" else ("chip-warn" if r["badge"] == "实测受限" else "")
        renamed = f'<span class="lic">原名 {esc(r["renamed_from"])}</span>' if r.get("renamed_from") else ""
        out.append(f'''<li class="lb-row{top}">
<span class="lb-rank" aria-hidden="true">{r["rank"]}</span>
<div class="lb-main">
<a class="lb-name" href="{esc(r["url"])}" target="_blank" rel="noopener">{esc(r["full_name"])}<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg><span class="sr-only">（在 GitHub 打开）</span></a>
<p class="lb-use">{esc(r["use_zh"])}</p>
<div class="lb-bar" aria-hidden="true"><i class="seg-fit" style="width:{r["fit"]}%"></i><i class="seg-coop" style="width:{r["coop"]}%"></i><i class="seg-track" style="width:{r["track"]}%"></i><i class="seg-maint" style="width:{r["maint"]}%"></i></div>
</div>
<div class="lb-score"><b>{r["total"]}</b><span>总分 / 100</span></div>
<div class="lb-meta"><span class="chip {badge_cls}">{esc(r["badge"])}</span><span class="stars">★ {fmt(r["stars"])}</span><span class="lic">{esc(r["license"])}</span>{renamed}<span>最近提交 {esc(r["commit"])} · {esc(r["commit_date"])}</span></div>
</li>''')
    out.append('</ol>')
    # 完整核验表（折叠）
    out.append('<details style="margin-top:16px"><summary>查看完整核验表（12 列）</summary><div class="details-body"><div class="tw" tabindex="0"><table><thead><tr><th>排名</th><th>仓库</th><th>最新提交（上海时间）</th><th>许可证</th><th>Star</th><th>适配</th><th>协同</th><th>追踪恢复</th><th>维护许可</th><th>总分</th><th>标注</th><th>用途</th></tr></thead><tbody>')
    for r in REPOS10:
        out.append(f'<tr><td>{r["rank"]}</td><td><a href="{esc(r["url"])}" target="_blank" rel="noopener">{esc(r["full_name"])}</a></td><td>{esc(r["commit"])} · {esc(r["commit_date"])}</td><td>{esc(r["license"])}</td><td>{fmt(r["stars"])}</td><td>{r["fit"]}</td><td>{r["coop"]}</td><td>{r["track"]}</td><td>{r["maint"]}</td><td><strong>{r["total"]}</strong></td><td>{esc(r["badge"])}</td><td>{esc(r["use_zh"])}</td></tr>')
    out.append('</tbody></table></div><p class="tbl-note">核验方式：GitHub REST API 读取仓库信息、许可证与默认分支最近一次提交；许可证为 NOASSERTION 的读 LICENSE 原文确认（uswds 为多许可）。Star 为 2026-12-18 复核读数。cal.com 原仓库已改名为 calcom/cal.diy，链接指向新名。</p></div></details>')
    return "\n".join(out)

def gen_repocards():
    out = ['<div class="cards">']
    for i, r in enumerate(REPOS10, 1):
        alt = f'{r["full_name"]} 评分卡：总分 {r["total"]}，适配 {r["fit"]}，协同 {r["coop"]}，追踪恢复 {r["track"]}，维护许可 {r["maint"]}，{r["badge"]}'
        out.append(f'<figure><img src="media/repo-{i:02d}.svg" alt="{esc(alt)}" loading="lazy" width="360" height="280"></figure>')
    out.append('</div>')
    return "\n".join(out)

def gen_top50():
    n = len(TOP50); total_stars = sum(r["stars"] for r in TOP50)
    mit = sum(1 for r in TOP50 if str(r["license"]).upper().startswith("MIT"))
    archived = [r["full_name"] for r in TOP50 if r["archived"]]
    recent = sum(1 for r in TOP50 if r["pushed_at"][:10] >= "2026-11-18")
    counts = {"all": n}
    for k, _ in CATS[1:]:
        counts[k] = sum(1 for r in TOP50 if r["cat"] == k)
    mx = max(r["stars"] for r in TOP50)
    o = []
    o.append(f'''<div class="stat-strip">
<div class="stat"><b data-count="{total_stars}">{total_stars:,}</b><span>前 50 合计星标（2026-12-18）</span></div>
<div class="stat"><b>{n}</b><span>候选核验 {DR["total_candidates"]} 个，按星标取前 {n}</span></div>
<div class="stat"><b>{mit} / {n}</b><span>MIT 许可证（读 LICENSE 原文修正后）</span></div>
<div class="stat"><b>{recent} / {n}</b><span>近 30 天内有过推送 · 已归档 {len(archived)} 个</span></div>
</div>''')
    o.append('<div class="tabs" role="tablist" aria-label="按类别筛选前 50 个仓库">')
    for i, (k, zh) in enumerate(CATS):
        if k != "all" and counts.get(k, 0) == 0: continue
        sel = "true" if i == 0 else "false"
        ti = "0" if i == 0 else "-1"
        o.append(f'<button type="button" class="tab" role="tab" id="tab-{k}" aria-selected="{sel}" aria-controls="r50panel" tabindex="{ti}" data-filter="{k}">{zh} <small>{counts.get(k, 0)}</small></button>')
    o.append('</div><p class="tbl-note" id="r50count" aria-live="polite" style="margin-bottom:10px">显示全部 50 个</p>')
    o.append('<div id="r50panel" role="tabpanel" aria-labelledby="tab-all"><ol class="r50" id="r50">')
    for r in TOP50:
        w = math.sqrt(r["stars"] / mx) * 100
        arch = ' <span class="arch">· 已归档</span>' if r["archived"] else ""
        lic = r["license"] if len(r["license"]) <= 22 else r["license"][:21] + "…"
        note = r["note_zh"] or r.get("description", "")[:40]
        o.append(f'''<li class="r50-row" data-cat="{r["cat"]}">
<span class="r50-rank" aria-hidden="true">{r["rank"]}</span>
<div class="r50-main"><a class="r50-name" href="{esc(r["url"])}" target="_blank" rel="noopener">{esc(r["full_name"])}<span class="sr-only">（在 GitHub 打开）</span></a><div class="r50-note">{esc(note)}{arch}</div></div>
<div class="r50-stars">{fmt(r["stars"])}<small>stars</small></div>
<div class="r50-bar" aria-hidden="true"><i style="--w:{w:.1f}%"></i></div>
<div class="r50-meta"><span class="lic">{esc(lic)}</span><span>推送 {r["pushed_at"][:10]}</span><span>{CAT_ZH.get(r["cat"], r["cat"])}</span></div>
</li>''')
    o.append('</ol><p class="r50-empty" id="r50empty" hidden>这个分类下没有仓库。</p></div>')
    o.append('<p class="tbl-note">条形长度按星标平方根缩放，便于比较量级；排名按星标降序。分类与中文注记为本站口径（推断）。已归档仓库保留在榜内并标注。</p>')
    return "\n".join(o)

FRAGMENTS = {
    "DIAGRAM": diagram_svg(),
    "REPOS10": gen_eldercare(),
    "REPOCARDS": gen_repocards(),
    "TOP50": gen_top50(),
    "LADDER": ladder_svg(),
}

def main():
    html = read("index.html")
    for name, frag in FRAGMENTS.items():
        pat = re.compile(r"(<!--GEN:%s-->).*?(<!--/GEN:%s-->)" % (name, name), re.S)
        if not pat.search(html):
            print("WARN: marker not found in index.html: " + name); continue
        html = pat.sub(lambda m: m.group(1) + "\n" + frag + "\n" + m.group(2), html, count=1)
    write("index.html", html)
    print("built: index.html, media/repo-01..10.svg, media/branch.svg, design-tokens.json")
    print("top50: stars={:,} mit={} archived={} recent={}".format(sum(r["stars"] for r in TOP50), sum(1 for r in TOP50 if str(r["license"]).upper().startswith("MIT")), [r["full_name"] for r in TOP50 if r["archived"]], sum(1 for r in TOP50 if r["pushed_at"][:10] >= "2026-11-18")))

if __name__ == "__main__":
    main()
