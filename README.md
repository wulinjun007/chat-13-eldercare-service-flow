# 对话 13｜养老机构适老化预约服务：流程、文案、异常与验收

- 在线页面：https://wulinjun007.github.io/chat-13-eldercare-service-flow/
- 完整报告：[report.md](report.md)（十节：需求、分层思维、GitHub 仓库、第一性原理、建站、100×、HMI 风险、心智模型、去 AI 味、验证）
- 交互工具：预约流程演练台（10 个状态、6 类异常、语音朗读、状态图）+ 界面验收检查器（两套标准、对比度、医疗词扫描、下载验收单）
- 视觉风格：撕页老挂历

## 本地运行

直接用浏览器打开 index.html 即可，无需安装依赖。

## 测试

```bash
node tests/core.test.js          # 核心逻辑单元测试
# 交互测试需 Playwright：tests/ui.interact.mjs 导出一个接收 page 的函数
```

## 说明

- 页面里 3 张照片为 AI 生成，已在图注标明；为了用 GitHub API 推送，图片以内嵌方式写进 index.html，assets/ 目录未入库。
- 人物、时间、费用都是对话里的虚构数据。Grok 生成的 6 张界面图和 PDF 未随对话导出，页面已标明。
- 对话来的内容标「来源：用户 Grok 对话，未独立核验」；阈值是建议值，推断已标注。试跑脚本和输出在 trials/。
- 代码以 MIT 许可发布；第三方仓库信息仅为引用。
