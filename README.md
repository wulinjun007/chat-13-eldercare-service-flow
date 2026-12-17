# 对话 13｜养老机构适老化预约服务：流程、文案、异常与验收

- 在线页面：https://wulinjun007.github.io/chat-13-eldercare-service-flow/
- 完整报告：[report.md](report.md)（13 节：需求、分层思维、GitHub 仓库、第一性原理、建站、全球标准、设计仓库 Top 50、借鉴落地、100×、HMI 风险、心智模型、去 AI 味、验证）
- 交互工具：预约流程演练台（10 个状态、6 类异常、7 条一键场景、语音朗读、通栏状态图）+ 界面验收检查器（两套标准、对比度刻度尺、医疗词扫描、下载验收单）
- 视觉风格：苹果发布会 Keynote 式分镜 + 便当格（参照 appleslides.com 与 apple.com 公开页面）；设计令牌在 [design-tokens.json](design-tokens.json)

## 本地运行

直接用浏览器打开 `index.html` 即可，无需安装依赖；或 `python3 -m http.server` 后访问 `http://localhost:8000/`。

## 目录

| 路径 | 说明 |
|---|---|
| `index.html` `styles.css` `app.js` | 站点本体，零依赖原生 HTML/CSS/JS |
| `lib/flow-core.js` | 状态机、无死路检查、对比度、医疗词扫描、两套验收标准、7 条场景（浏览器与 Node 通用） |
| `tools/build_site.py` | 从 `trials/*.json` 生成 `media/repo-01..10.svg`、`media/branch.svg`、`design-tokens.json` 与 `index.html` 的数据片段（标记位 `<!--GEN:NAME-->`，可重复运行） |
| `trials/` | 核验与试跑数据：`design-repos.json`（89 个设计仓库）、`eldercare-repos.json`（10 个适老相关仓库）、`verify.json`（验证结果）、xstate / axe 试跑脚本与输出 |
| `tests/` | `core.test.js` 单元测试；`ui.interact.mjs` 原版交互断言；`ui.redesign.mjs` 改版新增断言；`run.mjs` 验证运行器 |
| `iterations/` | `ROUND_LOG.md`（R1–R6 去 AI 味记录）、`deai_check.py`（规则扫描） |
| `media/` | 状态图以外的图片：评分卡 SVG、三分支图 SVG、3 张 AI 生成氛围照片（图注已标「AI 生成」） |

## 测试与验证

```bash
node tests/core.test.js                     # 单元测试 23 条
python3 iterations/deai_check.py .          # 去 AI 味扫描，应为 0
python3 tools/build_site.py                 # 重建 SVG 与数据片段
# 完整验证（需要 Playwright 与 axe-core 本地路径）
PW_PATH="$(npm root -g)/playwright/index.mjs" \
AXE_PATH=/path/to/axe-core/axe.min.js \
node tests/run.mjs --shots
```

最近一次结果见 `trials/verify.json` 与页面 13 节。

## 说明

- 3 张照片为 AI 生成，图注均标「AI 生成」，只做氛围示意，不是 Grok 原图；已外置为 `media/photo-*.jpg`。
- 人物（王阿姨 75 岁、儿子王建国）、时间（2026-12-20 14:00–15:00）、费用（50 元，已含月套餐）均为虚构。Grok 生成的 6 张界面图和一份 PDF 未随对话导出，页面已标明。
- 对话来的内容标「来源：用户 Grok 对话，未独立核验」；阈值是建议值，推断已标注。仓库星标、许可证、最近提交为 2026-12-18 GitHub API 读数。
- 图标内联自 [Lucide](https://github.com/lucide-icons/lucide)（ISC License）；设计规范借鉴来源与落地位置见页面 08 节与 `report.md` 第 08 节。
- 代码以 MIT 许可发布；第三方仓库信息仅为引用。
