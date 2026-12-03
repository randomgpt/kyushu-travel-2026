# 第三天手机攻略实施计划

> 执行：superpowers:executing-plans。复用已确认设计和行程，在当前仓库feature分支直接实施，不创建worktree。

**目标：** 新增可离线打开的day-three.html，并从总览和第二天进入。

**架构：** 静态HTML与页面CSS，复用guide-ui的四栏目、熊掌折叠和地图复制。独立model仅负责当天清单和安全存储。

**技术：** HTML/CSS、ES Modules、esbuild、node:test/JSDOM、Playwright。

**Spec：** docs/superpowers/specs/2026-12-03-day-three-guide.md

## 全局约束

按spec中日期/班次/地点/收费/关闭通知原样实施；无出租车、无指定席切换、不假定酒店、不给步行安全及预订作未核实保证。不改旧页功能，无新依赖；不push/PR/合并/发布，除非获得本任务授权。

## Review Focus

- 清单与其他日期隔离，损坏或受限存储不阻止导航、不覆盖损坏值。
- 从行程锚点跨入交通/地点时正确显示栏目；JS关闭时仍能阅读。
- 13:09返程车和14:00巴士有明确方向/站名，09:13神宫到站与09:12上一站不混淆。
- 320px、放大正文、所有详情展开，内容无横向溢出且按钮≥44px。
- 离线文件自包含，下载保持文件名，地图明确联网；既有页大小预算保持通过。

## Task 1：独立单元测试（先RED）

- [x] 新增tests/day-three-model.test.mjs，验证过滤重复/未知清单、不变更新、独立key、缺失/损坏/异常存储。
- [x] 用node --test tests/day-three-model.test.mjs运行，确认因model缺失失败。

## Task 2：独立集成测试（先RED）

- [x] 新增tests/day-three-page.test.mjs，运行真实构建脚本，验证导航/复制降级/清单恢复/离线资产/内部链接与行程信息。
- [x] 更新总览原本限定2天的集成与浏览器预期到3天；第三天实际文件必须存在。
- [x] 新增tests/browser/day-three.spec.mjs，覆盖上述Review Focus及独立日期存储。
- [x] 运行DOM集成测试，确认因day-three.html缺失和总览第三天缺失失败。

## Task 3：页面、状态与入口

- [x] 新增src/day-three-model.mjs：DAY_THREE_CHECKS、readDayThreeState、updateDayThreeState、writeDayThreeState，独立key kyushu-2026-12-08:v1；新增src/day-three.mjs挂载共享guide。
- [x] 新增src/day-three.html与src/day-three.css，完整行程/交通/地点/清单；首屏路线卡使用原生SVG与已有角色。
- [x] scripts/build.mjs新增day-three输出；src/overview.mjs第三天开放；第二天增加次日入口。
- [x] package.json纳入新测试，README补充第三天和离线文件；构建并运行单元、集成测试至GREEN。

## Task 4：独立验收测试与审查

- [x] 运行npm test，包括全套单元、DOM和浏览器测试；失败时保留诊断截图。
- [x] 生成并查看第三天手机各栏目截图，检查排版与所有交通内容。
- [x] 检查git diff --check、文件范围、来源和无错误导航。必要时按TDD修正本次问题。
- [x] 本地commit前读取commit/verification技能，测试与diff通过后提交到feature分支并报告hash。交付本地HTML/预览，发布仍需明确授权。
