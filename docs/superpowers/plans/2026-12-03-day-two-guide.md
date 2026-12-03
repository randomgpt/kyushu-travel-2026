# 第二天樱岛至丸尾手机攻略实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans。用户已要求按已确认路线直接制作为第一天同款HTML；在本会话内实施。

**Goal:** 交付可离线打开、能在手机上直接跟随的第二天详细攻略。

**Architecture:** 同一独立仓库新增第二个HTML入口，复用既有CSS和压缩照片。第二天独立model、页面交互脚本与少量样式，由既有esbuild构建器内联；不重构第一天逻辑。

**Tech Stack:** HTML、CSS、JavaScript ES modules、esbuild、node:test、JSDOM、Playwright。

**Spec:** `docs/superpowers/specs/2026-12-03-day-two-guide.md`

## Global Constraints

- 2026-12-07，两位成人；所有时刻日本时间；酒店未定。
- 公共交通、步行及已确认酒店接送；不得安排出租车。
- 目标13:57→14:30、后备14:31→15:20，固定15:55→16:49上山。
- 主线/后备换乘分别85/35分钟；不把15:55写成错过还能等下一班。
- 清单独立保存；HTML自身没有外部脚本、样式、字体、照片依赖。
- 仅feature分支本地提交；push/PR/merge遵循用户Git授权边界。

## Review Focus

- 非法或损坏存储不能选出不存在的车次。
- 第二天勾选和切换不得改写第一天记录。
- JS或localStorage不可用，正文、备用车次及地图仍可读。
- 正文展开、字体放大和底栏存在时不能遮挡或横向溢出。
- 周一餐厅休业、足汤开放、公交发车/到站区别应可在页内读到。

### Task 1: 独立单元测试

**Files:** Create `tests/day-two-model.test.mjs`; Modify `package.json`。

**Interfaces:** 消费`getTrainOption(selection)`、`restoreDayTwoState(raw)`、`updateDayTwoState(state, action)`及安全读写函数。

- [x] 先测试主线/后备85/35分钟、非法选择、不可变更新、未知清单项过滤、第二天存储键及拒绝存储降级。
- [x] 运行并确认因第二天功能尚未实现而失败。

### Task 2: 页面与构建

**Files:** Create `src/day-two-model.mjs`、`src/day-two.mjs`、`src/day-two.html`、`src/day-two.css`; Modify `scripts/build.mjs`、`src/index.html`、`src/styles.css`、`README.md`。

**Interfaces:** `getTrainOption(selection)`返回车次名称、出发/到达、换乘分钟；页面通过`data-train-option`操作，`data-check`记录准备项。

- [x] 实现model使单元测试通过。
- [x] 按spec写中文时间线、岛内玩法、交通操作、地图和未定酒店说明。
- [x] 扩展构建器生成`dist/index.html`及`dist/day-two.html`，各自完全内联。
- [x] 第一页增加第二页入口，第二页提供返回及自身下载。

### Task 3: 独立集成测试

**Files:** Create `tests/day-two-page.test.mjs`、`tests/browser/day-two.spec.mjs`; Modify `package.json`。

**Interfaces:** 消费实际构建产物及真实浏览器页面，不用假DOM代替页面交互。

- [x] 页面实现前先写DOM失败测试，覆盖车次切换与持久化、两天隔离、非法存储、禁用JS正文和所有锚点。
- [x] 页面通过后运行手机与桌面浏览器测试，检查全页展开、触摸大小、放大正文、离线、复制和页面往返。
- [x] 查看390px首屏及下方交通/清单截图；检查外链、日期和换乘分钟数。

### Task 4: 最终验证与交付

- [x] `npm test`全部通过；`git diff --check`无错误；检查diff仅限本任务。
- [x] 清理成功测试的临时产物，本地feature分支commit并报告hash/message。
- [x] 交付第二天HTML和预览；push、PR和合并按用户AGENTS单独授权，未执行。

### Task 5: Review 回归单元测试

- [x] 增加缺少`Object.hasOwn`时的车次与清单测试，确认原实现失败。
- [x] 兼容性修复后运行全部单元测试。

### Task 6: Review 修正

问题证据统一记录于 [Issue #6](https://github.com/randomgpt/kyushu-travel-2026/issues/6)。

- [x] 明确有人寄存营业时间与延后上岛步骤，细化足汤返港余量。
- [x] 修复实际下载文件的跨日链接、桌面导航高亮及旧浏览器启动。
- [x] 保留13:57／14:31 JR与15:55巴士，不增加景点或改变住宿区域。

### Task 7: Review 独立集成测试与最终验证

- [x] 增加真实下载后断网跨日、桌面导航、旧浏览器实际HTML启动测试，确认原实现失败。
- [x] 增加并运行寄存后备和返港时间的正文核验。
- [x] 运行完整单元、DOM集成与浏览器测试，人工查看手机页面。
- [x] 检查diff后本地feature分支提交，报告Issue、测试及未定酒店依赖；不发布。

Review 验证：15项单元、21项DOM集成、31项浏览器测试全部通过；另用WebKit iPhone 13检查离线图片、正文宽度与车次切换，并查看手机截图。独立复核确认修订未引入回归。原先复现失败的诊断产物保留于项目外的`/tmp/kyushu-review-red`，未纳入Git。
