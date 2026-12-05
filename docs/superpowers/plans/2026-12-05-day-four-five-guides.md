# 第四、第五天 HTML 攻略 Implementation Plan

> **For agentic workers:** 使用 superpowers:executing-plans，用户已授权按确认方案直接实现，不新建 worktree。

**Goal:** 提供与前三天一致的两份手机攻略，完整呈现已确认交通、导航和预约提醒。
**Architecture:** 静态HTML复用现有styles.css、guide-ui.mjs；新增共享每日清单状态及入口，仅供新两页使用；原三页不重构。build继续输出资源内嵌HTML。
**Tech Stack:** HTML/CSS、JavaScript ES Modules、Node test、JSDOM、Playwright。
**Spec:** docs/superpowers/specs/2026-12-05-day-four-five-guides.md

## Global Constraints

中文、熊本熊第一人称、保留已确认车次与顺序、不用出租车、不公开私人酒店和订单。第四天鹈户神宫图标，第五天神乐面具。未授权发布。

## Review Focus

- 巴士站与神宫/青岛站不能混淆，地图不伪装精确站牌坐标。
- 不把13:00安排写成已核实的划船截止时间，不把神乐写成已预约。
- 寄存按17:00前取回，住宿未定不捏造酒店步行。
- 两天清单与前三天隔离；存储被禁、损坏记录不能破坏阅读。
- 320px、离线、无JS、深链、前后日及总览入口均可用。

### Task 1：独立单元测试任务

- [x] 新增tests/daily-checklist.test.mjs：合法勾选去重、无效id过滤、损坏存储不覆盖、日期隔离、写入失败降级；先运行确认RED。
- [x] 实现src/daily-checklist.mjs与src/daily-guide.mjs，复用mountGuide，验证GREEN。

### Task 2：独立集成测试任务

- [x] 新增tests/day-four-five-page.test.mjs：成品脚本实际运行、深链切栏、清单保存及隔离、地图目标/所有锚点有效、单文件资源；先构建运行确认缺页RED。
- [x] 新增tests/browser/day-four-five.spec.mjs：手机四栏、进度持久化、地点按钮、离线与无JS、320/390/430/1280无溢出。
- [x] 将已有总览与日导航测试期望更新为5天，保留原日期/图标及未规划日期保护。

### Task 3：第四、第五天页面及入口

- [x] 新增src/day-four.html、src/day-five.html，共用已有CSS及新清单脚本，包含时间线、分步交通、地点、清单及官方资料来源。
- [x] 修改scripts/build.mjs构建两页；package.json纳入测试。
- [x] 修改src/overview.mjs新增两天卡片与用户指定图标；src/day-three.html增加下一天，原首页保持。
- [x] 运行单元及集成测试，确认GREEN。

### Task 4：独立最终验证与审查

- [x] 执行npm test全部相关测试；在手机宽度实际渲染截图检查布局，验证地图链接含明确目标。
- [x] 按executing-plans要求安排一次独立最终审查，处理重要问题并复测，清理通过的临时截图。
- [x] git diff --check与范围检查后本地commit，报告hash；提供两份本地HTML，等用户另行授权发布。

## 执行记录

- 新清单4个单元测试先RED后GREEN；新页面集成测试先因缺页RED，构建后GREEN。
- 第一轮npm test完整通过；新增四栏、320/390/430/1280px、离线和无JS浏览器测试均通过。
- 手机及桌面实际截图检查完成；两页约108/105 KB，无新图片请求。
- 独立最终审查结论Ready，无Critical/Important；清单在无JS时误导保存的提示已通过复现RED→修正GREEN，静态进度隐藏，明确未启用时不保存。
- Ruling: 未确定酒店只保留车站附近的住宿范围与步行假设；导航不包含私人酒店信息，不改变已确认交通。代价：订房后仍需落实住宿门口的步行段。
- 第二轮最终全量回归通过：57单元、117集成、129浏览器，共303项，退出码0；未push/PR/合并/发布。
