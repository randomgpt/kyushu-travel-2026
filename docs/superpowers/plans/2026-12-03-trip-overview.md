# 九州攻略聚合页实施计划

> **For agentic workers:** 使用superpowers:executing-plans，在本会话内实现已确认的独立总览页方案。

**Goal:** 让用户通过一个手机入口打开每天攻略。
**Architecture:** 新增overview静态入口，复用现有构建器与样式；元数据在构建时生成卡片，浏览器无需JS。
**Tech Stack:** HTML、CSS、JavaScript、esbuild、node:test、JSDOM、Playwright。
**Spec:** docs/superpowers/specs/2026-12-03-trip-overview-design.md

## Global Constraints

保留index.html及day-two.html地址；只开放两天攻略；其他日期标待规划；日期12月6日至14日；保持独立离线HTML和原清单键；不替换交通路线。

## Review Focus

待规划不能形成死链接；手机页头新增入口不能挤压；中文长标题不溢出；三份下载文件名与跨页链接一致；无JS及Pages子路径均可用。

### Task 1: 独立单元测试

- [x] 新增tests/overview.test.mjs，验证已完成卡可打开、待规划无链接、标题和描述安全转义、输出计数准确；先运行失败。
- [x] 实现src/overview.mjs，使单元测试通过。

### Task 2: 总览页面与跨页入口

- [x] 新增src/overview.html、src/overview.css；修改scripts/build.mjs生成dist/overview.html，内联照片与样式，无运行时JS依赖。
- [x] 每日页头和页尾加入总览入口；更新离线保存说明与README。

### Task 3: 独立集成测试

- [x] 新增tests/overview-page.test.mjs及tests/browser/overview.spec.mjs，先确认现有页面未满足入口要求。
- [x] 验证真实构建链接目标存在、320/390/1280px无溢出、关闭JS可导航、三页实际下载后断网往返、每日勾选保留。

### Task 4: 最终检查与本地提交

- [x] 完整npm test通过，查看手机截图，独立审查diff。
- [x] 清理成功测试临时产物，feature分支本地commit并报告；未获本任务发布授权前不push／PR／merge。

验证结果：npm test共75项通过（17单元、22 DOM集成、36浏览器）。WebKit iPhone 13离线往返与768px检查通过，已查看图片decode完成后的手机截图；独立审查无确定使用问题。预先复现失败的诊断截图保留在项目外`/tmp/kyushu-overview-red`。

### Task 5: 七县封面独立单元测试

- [x] 运行既有总览单元测试，确认卡片开放状态、计数和转义行为保持正确。

### Task 6: AI七县封面

用户明确要求将顶部樱岛单景更换为体现九州七县的AI生成图。

- [x] 内置imagegen生成七县主题插画，保留生成提示与来源记录；压缩WebP并内嵌。
- [x] 封面完整显示原比例，不裁掉任何一县；图注移到图外，更新alt和AI插画说明。

### Task 7: 封面独立集成测试与交付

- [x] 先复现旧图和裁切未满足七县封面的浏览器测试。
- [x] 运行320/390/1280px原图比例、alt、图注位置测试，并查看手机截图与压缩成图。
- [x] 完整npm test与diff检查通过后，本地feature分支提交；本任务发布授权待确认。

最终封面：熊本熊以地图向导身份带用户游九州；绿色观光列车缩至中景，神宫、长崎港、峡谷和温泉放大。以景观替代蛋糕、芒果；图片完整2:1显示、图注在图外。

本轮验证：npm test 78/78通过（17单元、22 DOM集成、39浏览器），WebKit离线手机原比例和宽度检查通过。最终封面77,568字节，总览HTML约150KB；原比例完整显示，图内无英文标题。
