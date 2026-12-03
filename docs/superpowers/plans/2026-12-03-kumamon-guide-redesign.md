# 本熊导游整站重构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将总览、第一天和第二天的完整攻略重构为浅色、本熊第一人称、具有场景角色与温暖细节的离线旅行手帖。

**Architecture:** 延续静态 HTML、CSS、原生 ES modules 与 esbuild，保留每日业务模型。共享模块负责栏目／哈希导航、展示计算、角色进度、复制反馈和动效偏好；四张角色图经 CSS 统一引用并在构建时内嵌，避免同页重复 Base64。正式页面以完整源码为基础，视觉稿只提供样式和交互参照。

**Tech Stack:** JavaScript ES2020、HTML、CSS、Node.js `node:test`、JSDOM、Playwright、esbuild；不新增运行时或开发依赖。

**Spec:** [已确认设计说明](../specs/2026-12-03-kumamon-guide-redesign-design.md)。执行前须同时读取该文件与本计划。

## Global Constraints

- 背景以白色与浅米色为主，不出现大片黑色背景；主色以 `#FAF8F4`、`#CA3828` 为基准。
- 导游以“本熊”自称；固定欢迎文案为“下一站，九州。跟着本熊出发吧。”。数据、限制与操作步骤保持明确。
- 保留 `overview.html`、`index.html`、`day-two.html`；总览两天可访问，其余待规划，不新增第三天或预订功能。
- 保留现有全部交通、时刻、后备、来源、许可及酒店未定状态；不安排打车，不重新估算班次。
- 正式清单分别为6项、8项；不得采用讨论稿的五项清单。
- 存储键保持 `kyushu-2026-12-06:v1`、`kyushu-2026-12-07:v1`；动效偏好独立使用 `kyushu-guide-ui:v1`。
- 四个每日栏目为行程、交通、地点、清单；已有锚点 ID 保留，JS禁用时正文顺序展示。
- 使用原生 `details/summary`；熊掌纸角旁保留“展开／收起”。普通文字对比度检查目标4.5:1，常用操作触摸区域至少44×44px。
- 手机标题约28—32px，正文约14—15px、行高1.8—1.9；不加载远程字体。
- 系统 `prefers-reduced-motion: reduce` 优先关闭动画和平滑滚动；另提供“轻微动效”开关。
- 四张角色图各256px，合计不得超过40KiB；三份HTML均为单文件，构建不联网。
- 单页预算为当前精确基线加150KiB：`index.html` 475045字节、`day-two.html` 333548字节、`overview.html` 306697字节；先排查重复内嵌等问题，不静默删内容或放宽预算。
- 不发布讨论稿外壳、设计说明、试玩工具栏、占位地图按钮；不向 main 直接提交，不执行 push／PR／merge／Pages发布。
- 所有命令使用 `rtk` 前缀。测试临时产物不提交；成功分析后清理，失败诊断资料先询问是否保留。

## Review Focus

1. 编码或损坏的 URL 片段：正常编码地名应定位，畸形 `%` 或未知 ID 不得令整页崩溃；由任务1、3、5的片段测试覆盖。
2. 保存了晚到路线却打开正常路线站点深链：显式目标应打开正常路线、展开祖先并显示行程，保留原勾选；由任务5测试，任务6适配每日控制器。
3. 真实下载后断网并首次完成清单：举旗图、CSS、脚本不能再发资源请求；由任务1构建测试及任务5真实下载浏览器测试覆盖。
4. 连续快速复制与异步权限失败：只呈现最后一次请求的对应地名反馈，失败不能显示成功、不抢焦点；由任务3的受控 Promise 测试覆盖。
5. 日常状态或偏好存储只读失败／格式不兼容：保留旧内容并退回内存操作，三种键不串写；由任务1、3、5覆盖。

---

## 文件结构与接口约定

这是一个相互依赖的整站体验重构，使用同一份计划。测试任务独立排在对应实现之前；本计划不在测试尚为预期红灯时提交代码。

| 文件 | 动作与职责 |
| --- | --- |
| `src/guide-model.mjs` | 新建，纯展示计算、偏好解析、可用栏目枚举 |
| `src/guide-navigation.mjs` | 新建，栏目、哈希、同页链接、祖先展开和历史定位 |
| `src/guide-ui.mjs` | 新建，公共UI入口、进度、复制反馈、动效开关；调用导航模块 |
| `src/overview-app.mjs` | 新建，调用公共UI，静态总览不依赖它显示内容 |
| `scripts/inline-assets.mjs` | 新建，内嵌HTML照片与CSS角色图，缺素材时构建失败 |
| `src/assets/guide-symbols.svg` | 新建，共享熊掌、地图、火车、巴士、地点、清单、旗帜等SVG symbols |
| `src/assets/kumamon-{welcome,direction,warning,complete}.webp` | 从已确认讨论稿复制，不重新生成 |
| `src/assets/kumamon-scenes.json` | 新建，四图的生成方式、提示词、尺寸和项目内路径，不带本机绝对路径 |
| `src/{index,day-two,overview}.html` | 修改，完整正文、公共组件、栏目包装和第一人称文案 |
| `src/{styles,day-two,overview}.css` | 修改，统一浅色视觉、手机到桌面布局及减少动态效果 |
| `src/{app,day-two}.mjs` | 修改，接入公共UI，保留业务模型和路线／车次渲染 |
| `src/overview.mjs` | 修改，静态日期卡文案与确认的13日／14日备注；保留转义和待规划规则 |
| `scripts/build.mjs` | 修改，SVG内嵌、CSS资产内嵌与总览脚本入口 |
| `package.json` | 修改，只扩充测试文件列表，不更换工具或依赖 |
| `tests/{guide-model,inline-assets}.test.mjs` | 新建，独立单元测试 |
| `tests/{guide-navigation,guide-ui}.test.mjs` | 新建，共享模块的DOM集成测试 |
| `tests/guide-content.test.mjs`、`tests/fixtures/guide-content.json` | 新建，实际构建页的内容和来源保留检查 |
| `tests/{page,day-two-page,overview-page}.test.mjs` | 修改，适应栏目显隐与新文案，保留原业务 invariant |
| `tests/browser/{guide-ui,guide-offline}.spec.mjs` | 新建，真实栏目交互、历史、角色与下载断网测试 |
| `tests/browser/{mobile,day-two,overview}.spec.mjs` | 修改，先切到对应栏目再检查，更新被替代的排版断言 |
| `README.md` | 修改，使用方式、新主题、动效偏好、真实离线说明与素材来源 |

### 共享接口

以下为本计划确定的名字与边界，后续任务直接使用，不重新命名。

```text
guide-model.mjs
  GUIDE_PANELS = ['itinerary', 'transport', 'places', 'checklist']
  GUIDE_UI_STORAGE_KEY = 'kyushu-guide-ui:v1'
  normalizePanel(candidate: string) -> 上述四种字符串之一，非法值回退itinerary
  getProgressView(checkedIds: readonly string[], validIds: readonly string[])
    -> { completed: number, total: number, percent: number,
         scene: 'welcome'|'complete', message: string }
  parseMotionPreference(raw: string|null) -> {version:1,motion:boolean}|null
  canAnimate(reducedMotion: boolean, preference: {version:1,motion:boolean}|null) -> boolean

guide-navigation.mjs
  mountPanels(doc: Document, options?: {beforeReveal?: (target: Element) => void}) -> void

guide-ui.mjs
  mountGuide(doc: Document, options?: {beforeReveal?: (target: Element) => void})
    -> { updateProgress(checkedIds: readonly string[], validIds: readonly string[],
                        options?: {announce?: boolean}): void }

inline-assets.mjs
  inlineAssets(html: string, assetDirectory: URL) -> Promise<string>
```

`getProgressView`按有效ID去重计数，未知ID不计；总数为0时返回0%、welcome。全满文案使用“都齐啦！本熊挥挥旗，咱们出发吧。”；其余文案清楚说明确认数。偏好只接受版本1且motion为boolean；系统减少动态优先。

### 静态DOM契约

- `[data-guide-panel="itinerary|transport|places|checklist"]` 是栏目包装；内部原 `#itinerary/#transport/#places/#checklist` 与所有深层ID不变。JS挂载前包装不带hidden。
- 底部保留 `.bottom-nav`，增加 `data-guide-nav`；原生锚点链接分别是 `#itinerary/#transport/#places/#checklist`，当前链接为 `aria-current="location"`。不使用ARIA tab角色，保留链接键盘行为。
- 角色容器使用 `[data-guide-mascot="welcome|direction|warning|complete"]`，CSS背景图承载装饰插画；不在JS里拼素材URL。
- 准备路线使用 `[data-guide-progress]`、`[data-progress-mascot]`、`[data-progress-message]`；保留原 `progress`、`[data-progress]` 和 `[data-check]`。
- `input[data-motion-toggle]` 是“轻微动效”开关，放在三页共用页尾的显示偏好区域。
- 地点沿用 `[data-place]`、`[data-copy]`、`[data-copy-status]`；成功反馈包含对应日文名，按钮短暂为“本熊收好啦”。可视提示如另设浮层，不重复朗读同一反馈。
- CSS根变量各声明一次 `--scene-welcome/direction/warning/complete: url("assets/kumamon-….webp")`；组件引用变量，不重复写原始URL。
- `<!-- INLINE_GUIDE_SYMBOLS -->` 是三页SVG符号占位，构建时替换成symbols；页面不外链SVG文件。

## 执行准备与提交规则

执行阶段先使用 `superpowers:using-git-worktrees` 建立 `feature/kumamon-guide-redesign` 隔离工作区。当前 `feature/trip-overview` 比 main 多四个已授权提交：`66afc14`、`762f92a`、`2516f34`、`bdefae1`；还需带入本计划提交。

从最新 `origin/main` 创建新分支后，只将尚未在主线的这条已确认提交链按顺序带入；若主线已包含，不能重复 cherry-pick。先检查 `git log origin/main..feature/trip-overview` 与 `git diff`；原工作区的讨论稿资产从其绝对路径只读复制，不丢弃原图。遇到来源不明的改动或无法确定的冲突即停止说明。

进入实现前读取用户要求的 common guidance 与 TypeScript/JavaScript 对应 guidance。跑一次实施基线 `rtk proxy npm test`，记录结果；本计划编写前的已知基线为17单元、22 DOM、39浏览器，共78项通过。

测试任务的“红灯”只允许来自本任务新增且尚未实现的需求；出现既有回归或无关失败按AGENTS区分证据处理。测试任务完成到红灯后交给下一实现任务，待配对绿灯后才一起提交。测试任务不得被合并为功能任务末尾的附注。

## Task 1：独立单元测试——进度、偏好与资源内嵌

**Files:** 新建 `tests/guide-model.test.mjs`、`tests/inline-assets.test.mjs`；修改 `package.json` 的 `test:unit`。

**Interfaces:** Consumes上面的共享接口；Produces可独立运行、在任务2实现后必须变绿的单元测试，不修改产品源码。

- [ ] **Step 1：编写进度、栏目和偏好用例。** 至少覆盖0/部分/全满/取消、6/8项、去重未知ID、空清单、坏JSON/未知版本/非boolean、系统减少动态优先；测试不可修改传入数组。关键断言如下：

```js
assert.equal(getProgressView(['a', 'a', 'unknown'], ['a', 'b']).completed, 1);
assert.equal(getProgressView(['a'], ['a', 'b']).percent, 50);
assert.equal(getProgressView(['a', 'b'], ['a', 'b']).scene, 'complete');
assert.equal(getProgressView(['a'], ['a', 'b']).scene, 'welcome');
assert.equal(getProgressView([], []).percent, 0);
assert.equal(normalizePanel('unknown'), 'itinerary');
assert.equal(parseMotionPreference('{"version":2,"motion":true}'), null);
assert.equal(parseMotionPreference('{"version":1,"motion":"yes"}'), null);
assert.equal(canAnimate(true, {version:1,motion:true}), false);
```

- [ ] **Step 2：编写构建函数测试。** 用测试自建临时目录写少量固定字节的 `.webp` 文件，验证 `src="assets/a.webp"` 与 `url("assets/b.webp")` 均被替换成正确data URI，绝对HTTPS资料链接不变；文件不存在时reject，已有data URI不二次编码。测试结束自行清理临时目录。
- [ ] **Step 3：运行预期失败。** `rtk proxy node --test tests/guide-model.test.mjs tests/inline-assets.test.mjs`；预期仅为两个新模块缺失，保存用例名称和失败原因，不提交红灯。
- [ ] **Step 4：任务2完成后复跑同一命令。** 所有上述用例PASS，才将本任务标为最终完成；测试与任务2一并提交。

## Task 2：纯展示模型与离线素材构建

**Files:** 新建 `src/guide-model.mjs`、`scripts/inline-assets.mjs`、四张角色WebP、`src/assets/kumamon-scenes.json`；修改 `scripts/build.mjs`，配对任务1测试与 `package.json`。

**Interfaces:** Consumes任务1断言与共享接口；Produces `getProgressView` 等四个纯函数及 `inlineAssets`，暂不改变页面导航或业务模型。

- [ ] **Step 1：实现 `src/guide-model.mjs` 的既定接口。** 返回新对象，不修改参数；非法栏目回退，偏好解析不抛错；6/8项使用传入的有效ID列表而非写死总数。
- [ ] **Step 2：复制已确认角色图并写来源记录。** 来源目录为原工作区 `/Users/piggytommy/projects/travel/.superpowers/brainstorm/76869-1796280337/content/`，四文件名已在spec列明。从 `kumamon-scene-assets.json` 保留生成方式与提示词，转为项目相对路径；不重新生成或把本机绝对路径写进提交。
- [ ] **Step 3：实现 `inlineAssets(html, assetDirectory)` 并接入构建。** 只内嵌项目内 `.webp` 的HTML `src`及CSS `url`，路径限定文件名，缺文件reject；沿用esbuild脚本内嵌及关闭标签转义。角色状态通过CSS变量／属性切换，避免JS中的延迟网络引用。
- [ ] **Step 4：运行任务1和既有测试。** `rtk proxy npm run test:unit`、`rtk proxy npm run test:integration`；预期新增单元用例与既有DOM全部PASS，页面原功能保持可用。
- [ ] **Step 5：检查diff并提交配对成果。** 只stage本任务产品文件和任务1测试文件，执行 `rtk proxy git diff --cached --check`，提交 `feat: 添加本熊展示模型与离线素材构建`；报告hash。

## Task 3：独立DOM集成测试——栏目、历史、反馈与动效

**Files:** 新建 `tests/guide-navigation.test.mjs`、`tests/guide-ui.test.mjs`；修改 `package.json` 的 `test:integration`。

**Interfaces:** Consumes `mountPanels`、`mountGuide` 及静态DOM契约；Produces共享组件的交互红灯用例。用JSDOM构造最小DOM，不修改每日模板来帮助测试通过。

- [ ] **Step 1：编写栏目导航用例。** 构造四个包装、嵌套关闭的 `details` 和底部链接，验证默认行程、一次仅一个可见栏目、带片段首开、同页深链、同一hash再次点击、`hashchange`、原生键盘可达、回调先于目标显示。包括 `#%` 和正常编码的中文ID：

```js
assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
assert.equal(doc.querySelector('#deep-step').closest('details').open, true);
assert.equal(doc.querySelector('a[href="#transport"]').getAttribute('aria-current'), 'location');
assert.equal(doc.querySelectorAll('[data-guide-panel]:not([hidden])').length, 1);
assert.deepEqual(errors, []); // 畸形片段或matchMedia缺失时也不能启动报错
```

- [ ] **Step 2：编写进度、偏好与复制用例。** `updateProgress`分别输入6/8项，断言原生progress、percent、`data-guide-mascot`和n/N一致；恢复时不播新完成反馈，取消全满能退回。模拟不可读／不可写／坏偏好原值，断言不覆盖、不改每日键。模拟 `matchMedia` 缺失和动态切换，关闭动效时不能请求平滑滚动。
- [ ] **Step 3：编写异步反馈竞态用例。** 以可控Promise让A先复制、B后复制但先完成，断言最后反馈保持B的日文名；拒绝、缺失Clipboard API时提供“长按”方法，焦点不动，不出现“已复制”。成功后按钮短暂“本熊收好啦”并可恢复，重复操作不会残留旧计时器状态。
- [ ] **Step 4：执行预期红灯。** `rtk proxy node --test tests/guide-navigation.test.mjs tests/guide-ui.test.mjs`；预期为新模块缺失或功能未实现。任务4之后同一命令必须PASS；不提交红灯。

## Task 4：共享导航与本熊UI模块

**Files:** 新建 `src/guide-navigation.mjs`、`src/guide-ui.mjs`；配对任务3测试与 `package.json`。

**Interfaces:** Consumes任务2纯函数及静态DOM契约；Produces `mountPanels(doc, {beforeReveal})`、`mountGuide(doc, {beforeReveal})`与 `updateProgress(...)`。页面无栏目／无清单时相应部分为空操作，可用于总览。

- [ ] **Step 1：实现栏目与目标解析。** 仅拦截同文件的片段链接，解码失败不抛错，使用 `getElementById` 避免将用户片段拼CSS选择器。显示目标包装前调用 `beforeReveal(target)`，打开目标的关闭 `details` 祖先；保持哈希与浏览器历史，不维护另一套选中栏目持久化状态。
- [ ] **Step 2：实现 `mountGuide` 的进度与复制适配。** 调用既定模型更新原生progress、n/N、角色属性及百分比CSS变量；只在 `announce:true` 的真实操作反馈。复制按最后请求生效规则处理，状态写入用textContent；保持原 `[data-copy-status]`，不用HTML插入日文字符串。
- [ ] **Step 3：实现独立动效偏好。** 读取 `kyushu-guide-ui:v1`，读异常或不兼容记录不覆盖旧值；只在用户切换时写入。body用 `data-motion="on|off"`，系统减少动态优先；平滑滚动与CSS过渡均遵守这个结果。监听媒体变化，旧环境无matchMedia也可启动。
- [ ] **Step 4：运行配对测试和回归。** `rtk proxy npm run test:unit`、`rtk proxy npm run test:integration`；预期任务3和原DOM测试全部PASS。
- [ ] **Step 5：检查diff并提交。** `rtk proxy git diff --cached --check`，提交任务3与本任务文件：`feat: 添加栏目导航与本熊交互组件`；此时每日模板尚未接入新UI。

## Task 5：独立整页集成测试与浏览器用例

**Files:** 新建 `tests/guide-content.test.mjs`、`tests/fixtures/guide-content.json`、`tests/browser/guide-ui.spec.mjs`、`tests/browser/guide-offline.spec.mjs`；修改三份既有DOM测试、三份既有浏览器测试与 `package.json` 集成测试列表。

**Interfaces:** Consumes实际 `dist/{index,day-two,overview}.html`、共享DOM契约及现有业务模型；Produces任务6必须通过的实际页面验收用例。

- [ ] **Step 1：在改模板前记录内容基线。** fixture只记录原深层ID、站点集合、交通步骤数量、时刻表单元格、全部官方来源与照片许可URL、地图URL，不冻结需要改写的整段文案或CSS。测试保留6/8个check ID、正常／晚到站点、推荐85/后备35分钟余量，及两天正确下载名。
- [ ] **Step 2：编写正式构建页内容断言。** 验证第一天四个地点卡、第二天游客中心／汤之平／足汤及原 `#island` 玩法仍存在；所有可达性和来源与fixture对应；正文无打车建议、无试玩占位文字。无JS时所有栏目顺序可读，正常／晚到下午段用标题明确区分备选关系，JS专属控件不露出失效操作。总览9天、两条真实入口、13日福冈看球与14日18:15备注保留，未规划日期无链接。验证四个CSS角色变量均为data URI、无 `assets/` 资源请求；预算采用本计划精确字节上限。
- [ ] **Step 3：迁移受新UI影响的既有测试。** 浏览器在勾选前先点清单、换车前点交通、测地点前点地点；DOM默认隐藏其他栏目是新行为。替换“总览完全无script”为“无外部script，关闭JS仍可读静态日期卡”；实景照片alt断言只检查实景图，装饰图按其语义检查。更新新标题文案断言，同时继续单独确认福冈／鹿儿岛／丸尾目的地内容，不能删除业务断言换取绿灯。
- [ ] **Step 4：编写浏览器交互与深链测试。** 两天逐栏目检查320/390/430/620/1280px、200%文字放大、触摸区域、键盘熊掌展开、进度0→全满→取消→刷新。直接打开 `index.html#stop-senganen` 且保存late+勾选maps时，应显示正常路线并保留maps；第二天 `#baggage-fallback`、`#shore-guide` 能切到正确栏目并展开，前进后退恢复相应目标。

```js
await page.goto('/day-two.html#baggage-fallback');
await expect(page.locator('#baggage-fallback')).toBeVisible();
await expect(page.locator('.bottom-nav a[href="#transport"]'))
  .toHaveAttribute('aria-current', 'location');
await page.locator('.bottom-nav a[href="#checklist"]').click();
await expect(page.locator('[data-check]')).toHaveCount(8);
await page.locator('[data-check="towel"]').check();
await expect(page.locator('progress')).toHaveAttribute('value', '1');
await expect(page.locator('[data-progress]')).toHaveText('1 / 8');
```

- [ ] **Step 5：编写真正下载的离线测试。** 用页面download入口把三文件按suggestedFilename放同一目录；新浏览器上下文设为offline，再用file URL打开，往返总览／每日、切换交通与所有勾选、首次完成显示complete角色。记录HTTP(S)资源请求，断言为0；检查 computed backgroundImage 中data URI可解码、角色显示而非仅class变化。复制在file受限时要如实给手动方式。
- [ ] **Step 6：运行红灯并辨别原因。** `rtk proxy npm run test:integration`，再 `rtk proxy npm run build` 和 `rtk proxy npx playwright test tests/browser/guide-ui.spec.mjs tests/browser/guide-offline.spec.mjs`；预期仅为正式模板未接入新结构、样式和角色。保存失败测试名；任务6之后对应命令必须PASS。本任务不提交红灯。

## Task 6：三页完整排版、文案与功能接入

**Files:** 修改 `src/{index,day-two,overview}.html`、`src/{styles,day-two,overview}.css`、`src/{app,day-two,overview}.mjs`、`scripts/build.mjs`、`README.md`；新建 `src/overview-app.mjs`、`src/assets/guide-symbols.svg`；配对任务5全部测试。

**Interfaces:** Consumes任务2、4公共接口，任务5的完整内容基线；Produces完整可用三页，不保留讨论稿的演示行为。

- [ ] **Step 1：制作静态公共符号与视觉基础。** SVG符号使用 `guide-paw/map/train/bus/pin/check/flag` 等前缀，不混淆巴士和火车；三模板加symbols占位。重做公共样式变量、字体、分隔线、按钮、纸角与角色CSS；原生details在无JS时仍显示展开／收起。浅色、对比度、44px目标、底部safe-area和减少动态规则一起应用。
- [ ] **Step 2：重排第一天完整模板。** 按spec表格包装四栏目；费用移入清单，来源、下载及跨页保留共用页尾。六项清单的id不变；无JS时两种下午方案明确标为正常／晚到备选，挂载JS后再按既有mode隐藏其一，不能把候选组合成必去路线。加入本熊场景提示、第一人称欢迎与四张地点卡。删除打车建议，保留同段已有JR/CityView说明及全部票务条件，不删掉长篇操作步骤来压缩版面。
- [ ] **Step 3：重排第二天完整模板。** 保留八站行程与八项清单；将原 `#island` 的完整玩法纳入地点栏目并保留ID，将市电／轮渡／岛内巴士／JR／上山／酒店末段／完整后备保留在交通。地点欢迎区、玩法索引、熊掌编号和每卡导览使用v3；其他组件使用v2。候选乌岛、赤水等仍为候选，不加进必去路线。
- [ ] **Step 4：接入两天控制器。** 去掉重复复制监听和旧IntersectionObserver栏目高亮；保留原模型、路线编号、票务说明和列车计算。声明可选 `guide` 引用，初始业务状态准备好后调用 `mountGuide(document,{beforeReveal})`；第一天回调在明确目标位于另一路线时以 `setMode` 切换后重渲染。每次业务render用原CHECKLIST_IDS或DAY_TWO_CHECKS调用updateProgress；只有勾选操作传announce:true，刷新、换车与路线变化均false。
- [ ] **Step 5：重做静态总览并接入偏好。** 延续独立入口与原首页，采用已确认2:1插画和日期卡，先生成静态链接，再由 `src/overview-app.mjs` 调用mountGuide渐进增强。`src/overview.mjs`继续转义文本、过滤异常href并只开放两天；13/14日备注不伪造其他路线。build给总览内嵌脚本并替换SVG占位。
- [ ] **Step 6：完成真实地点反馈与页尾。** 使用既有对应地图URL并带noopener；所有复制操作走公共模块，复制成功反馈对应日文名，失败保留原地名可长按。将动效开关放共用页尾，下载仍为原文件名。README说明新主题、状态边界、角色生成记录和离线用法，不写已发布。
- [ ] **Step 7：运行配对验收。** `rtk proxy npm run test:unit`、`rtk proxy npm run test:integration`，再 `rtk proxy npx playwright test tests/browser/guide-ui.spec.mjs tests/browser/guide-offline.spec.mjs`；全部PASS。检查构建角色的初始与complete状态不含本地／网络资源引用。
- [ ] **Step 8：审查范围并提交。** 只提交上述模板、样式、控制器、构建、README、任务5测试与fixture；`rtk proxy git diff --cached --check`通过后提交 `feat: 重构本熊导游三页旅行手帖`。不得stage讨论稿目录或test-results。

## Task 7：独立完成前回归、视觉验收与交付

**Files:** 验证任务5的全部浏览器用例、`tests/{page,day-two-page,overview-page,guide-content}.test.mjs`、`dist/`；仅在发现本次问题时修改对应实现和测试，不生成长期Bug markdown。

**Interfaces:** Consumes任务6三页与实际构建结果；Produces可review的本地成品、全套测试证据和待发布状态。

- [ ] **Step 1：运行完整测试入口。** `rtk proxy npm test`；必须覆盖单元、DOM集成、全部既有与新增Playwright用例并exit 0。遇到失败先定位，修复仅限本计划范围；新增失败用例后修复，重新运行受影响与全套检查。不得依靠修改无关代码做绿。
- [ ] **Step 2：逐页视觉验收。** 390px与1280px打开总览、第一天、第二天，逐个栏目滚到末尾；另看320px及200%放大。核对第一人称、无大片黑底、地点卡角色密度、纸角、实际6/8进度、清单全满与取消、页尾可触摸和底部不遮正文。截图是临时诊断资料，不作为产品资源提交。
- [ ] **Step 3：核对内容、体积和请求。** 对照fixture与spec核对关键交通条件及无打车建议；四角色合计≤40960字节，三文件分别≤475045/333548/306697字节；真实离线跨页及complete图均可用，无外部样式、字体或图片请求。对主体文字和按钮核对至少4.5:1及44×44px目标。
- [ ] **Step 4：处理发现与清理。** 发现Bug时提议GitHub Issue并等待单独确认，不能擅自创建；不以本地文档作长期Bug系统。成功测试临时结果主动清理；失败且含trace／截图先问是否保留。若本轮修复带来新commit，提交前完成对应测试和diff检查并报告hash。
- [ ] **Step 5：交付本地预览与证据。** 用现有 `rtk proxy npm run preview` 展示完整站点，报告三页实际体积、测试通过数、所做本地commit与已知限制；尚未授权push/PR/merge/发布，不把预览称作线上新版。

## 自审记录与执行交接

计划写完后按writing-plans的五项自审：

- [x] Spec coverage：spec第3—7节落在任务6；第8节落在任务1—4、6；第10节对应独立任务1、3、5、7；Git边界落在执行准备及交付。
- [x] Step scan：每步有具体文件、接口、数值或通过命令；测试任务各自产出红灯，再由配对功能任务验证绿灯后提交。
- [x] Type consistency：`mountGuide/mountPanels/beforeReveal/updateProgress`命名和参数一致；素材与DOM属性在构建、运行和测试间一致。
- [x] Review Focus：五类风险分别指向任务1、3、5的具体测试，没有交给最后口头检查。
- [x] Proportion：实现只锁定架构、接口与测试断言，函数体和常规CSS细节交实施者完成，不复制整套讨论稿代码。

本计划与共享接口耦合较强，建议 Native：主线程顺序实现，最终由最强可用模型的新审阅者做整分支检查；无需每个任务都另起实现者。Subagent-driven也可选择，代价是每个任务都增加独立实现与审阅上下文。

待用户确认计划与执行方式后，Native进入 `superpowers:executing-plans`；Subagent-driven进入 `superpowers:subagent-driven-development`。两种方式都先按worktree技能建立隔离环境，授权边界均止于本地实现与commit。
