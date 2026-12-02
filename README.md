# 九州旅行案内 · 2026

2026 年九州旅行的独立项目，包含 12 月 6 日福冈赴鹿儿岛的第一天，以及 12 月 7 日樱岛赴丸尾温泉的第二天手机攻略。

手机访问：[打开九州旅行攻略](https://randomgpt.github.io/kyushu-travel-2026/)

第二天：[樱岛至丸尾温泉](https://randomgpt.github.io/kyushu-travel-2026/day-two.html)。两天在页头可相互切换。

## 使用

- 直接打开 `dist/index.html`（第一天）或 `dist/day-two.html`（第二天）；样式、脚本与实景照片全部内联，行程正文和照片可离线查看。
- 手机建议通过 GitHub Pages 网址访问；地图和官方资料需要网络。
- 清单与路线选择保存在当前浏览器，两天分别保存，不会在两台手机之间同步。
- 不含账号、定位、访客统计、预订凭证或确定的酒店信息。

## 开发与测试

```sh
npm ci
npx playwright install chromium
npm test
npm run preview
```

`npm test` 分别运行单元测试、DOM 集成测试和浏览器集成测试，并重建单文件。浏览器测试覆盖 320、390、620 和 1280px 宽度、键盘操作、触摸目标与刷新持久化。预览地址为 `http://127.0.0.1:4173`。

第二天的测试还覆盖正常/后备JR切换后的85/35分钟换乘余量、两天状态隔离、JS禁用、离线照片与交通步骤、全页展开和正文放大。第一晚酒店暂按鹿儿岛中央站附近安排，丸尾酒店未定；详情和未确认部分已写在页面内。

## 视觉与素材

采用用户确认的日本地方观光手册视觉：白底、海蓝色、实景照片拼版；路线按景点编号与交通连接组织。清单和晚到备选功能保留。

照片来自 Wikimedia Commons，原始信息与许可记录在 `src/assets/credits.json`，网页底部也提供署名、来源和许可证链接。设计参考 PULCO STUDIO 的地域观光页面与旅色的行程结构，页面代码独立实现。

三张照片已缩放并转换为 WebP，共约 180 KB（原 JPEG 共约 788 KB）。仍内嵌在 HTML 中，下载离线版不需要另外保存图片。樱岛宽 960px，庭园和街景宽 640px；转换使用 `cwebp -q 68 -m 6 -metadata none -resize <宽度> 0 原图.jpg -o 图片.webp`。原图来源保留在素材记录中，日常构建不需要图片编码工具。

## 发布

唯一仓库：`randomgpt/kyushu-travel-2026`。仓库和 GitHub Pages 公开访问。

`.github/workflows/pages.yml` 在 PR 中执行检查；合并到 main 并通过全部测试后，仅将 `dist/` 发布到 Pages，不部署开发文档和测试文件。仓库已启用 GitHub Actions 作为 Pages 发布来源。

行程、赠票规则与参考车次的官方来源已列在网页底部。所有时间为日本时间，车次未预订，酒店尚未确定。
