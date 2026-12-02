# 日本地方观光手册改版 Implementation Plan

> **For agentic workers:** 使用 superpowers:executing-plans 在当前专用 feature 分支逐项实现，完成后独立整体审查。

**Goal:** 按用户已确认的 B+C 方案重做第一天攻略的字体、布局、照片和行程组织。

**Architecture:** 继续用现有静态单文件构建。新增路线展示数据与照片内联支持，保留存储模型和交互入口。

**Tech Stack:** HTML、CSS、JavaScript、esbuild、node:test、jsdom、Playwright。

**Spec:** `docs/superpowers/specs/2026-12-02-japan-guide-design.md`

## Global Constraints

- B 白底海蓝照片拼版 + C 编号行程，不采用传统和风 A。
- 只修改第一天；原有活动资格、车次、预算语义不变。
- 照片有来源、内联、可离线；320px 起可用；正文 16px。
- 在已有且干净的 feature/day-one-guide 专用工作目录完成；不触及 main、不 push、不发布。

## Review Focus

1. 切换晚到路线后可见站点编号连续，交通注释与路线一致。
2. 图片实际为鹿儿岛相关景观，授权与署名完整，不制造已预订或实时景象。
3. file:// 和 Pages 子路径下图片、CSS、JS 均无外部运行时依赖。
4. 320px、大字体与减少动画下页面无横向溢出，固定导航不遮挡最后内容。
5. 重排结构后清单持久化、复制、键盘展开和赠票条件仍正常。

## 文件职责

- `src/index.html`：照片拼版、行程结构和图文内容。
- `src/styles.css`：海蓝视觉、中文字体层级、响应式布局。
- `src/route.mjs`：可见站点编号数据；`src/app.mjs` 消费。
- `src/assets/`：授权照片；`scripts/build.mjs` 内联照片。
- `tests/route.test.mjs`：独立路线单元测试。
- `tests/page.test.mjs`、`tests/browser/mobile.spec.mjs`：集成及真实浏览器验证。

## Tasks

- [x] 1. 独立单元测试：先验证 normal/late 可见站点编号连续与未知 mode 退回 normal，观察 RED。
- [x] 2. 实现路线数据与图文页面、内联素材构建；单元测试 GREEN。
- [x] 3. 独立集成测试：先断言照片 data URL、站点编号、交通连接条和切换一致性，观察 RED，再接入展示逻辑。
- [x] 4. 独立浏览器验收：320/390/620/1280px、触摸与键盘、离线照片加载、保存恢复、中文字体和布局；检查截图。
- [x] 5. 整体审查；重要问题补回归测试修复。完整测试与 diff 检查后提交 feature 分支，交付 HTML 与预览。

## 验收记录

- 单元测试先观察到缺少路线模块的 RED，再实现并通过；新 DOM 集成断言先观察到照片与编号缺失的 RED，再接入并通过。
- 整体只读审查提出市内交通耗时缺失的问题，新增回归测试先复现 RED。补充 JR 仙巌園—鹿児島约3—4分钟、御楼门附近步行约15分钟；正常路线返天文馆步行约10—15分钟；晚到 CityView 回天文馆车程按2026官方路线分段合计约48分钟，并提示绕行和候车另计。酒店未知时维持条件说明。
- 最终 `npm test`：9项单元 + 9项 DOM 集成 + 7项 Chromium 浏览器测试，25/25通过。
- 320/390/620/1280px、离线照片、正文放大、连续编号、键盘操作、触摸尺寸和清单恢复均通过。手机及桌面截图已检查，存于 docs/preview-*.png。
- 原存储模型没有修改。未购买模板、未复制模板源码、未 push 或发布；保持独立仓库 feature 分支。
