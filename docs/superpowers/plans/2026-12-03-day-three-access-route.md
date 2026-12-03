# 第三天行程与提前购票提醒实施计划

> 按用户已确认方案直接实施，使用 Superpowers executing-plans 与 TDD。不建 worktree，不 push、不创建 PR、不发布。

## 已确认方案

日期2026-12-08（周二），2人、一只大箱子。08:58丸尾③→09:13神宫；09:15—09:30在大鸟居旁案内所寄箱后立即步行去牧场，预留60—75分钟；10:30—10:45抵达，12:40离开园内、12:55候车；13:09→13:16巴士回神宫；13:25—14:25参拜；14:25—14:45取箱；15:00候车，15:15→15:28 Access去JR霧島神宮駅；17:08雾岛14号→18:42宮崎，普通车指定席用有效全九州JR Pass在日本办理。无出租车。行李寄存、步行路况和指定席均不冒称已预约或完全核实。

一日券正式名称「霧島のったりおりたりマイプラン」，成人1,500日元、两人3,000日元，覆盖早晨普通巴士及下午Access，不覆盖高崎观光牧场返程。提前购买12月8日电子票或12月7日纸票；08:58普通巴士车上不售一日券，丸尾案内所周二休息，不能当天早晨现场购买。电子票出示tabiwa App使用画面。

## 文件与边界

- 更新src/day-three.html：四栏目、首页摘要、来源与购票提醒；增加Access站牌地点卡，将都城站替换为JR神宫站。保留既有牧场返程站定位修正和深链。
- 更新src/day-three-model.mjs：新增bus-ticket清单项，保留v1存储键和八项旧ID，旧记录默认不勾选新项。
- 更新src/overview.mjs第三天摘要，重建dist/day-three.html和dist/overview.html。其他日期不改。
- tests/day-three-model.test.mjs、tests/day-three-page.test.mjs、tests/browser/day-three.spec.mjs覆盖新增提醒的存储、跨栏链接、离线与手机可读性。

## 独立任务

- [x] T1 单元测试：先写新清单项可切换、持久化，恢复旧记录不误勾新项的测试；运行并观察RED。
- [x] T2 集成测试：先更新路线与步行起点契约，新增购票提醒→交通→地点及离线清单深链测试，运行DOM测试观察RED。
- [x] T3 实施：按已确认方案更新四栏目、总览、清单及设计记录；构建，令以上测试GREEN。
- [x] T4 验证：运行完整npm test（unit、DOM、Playwright），检查320/390px交通/购票截图、锚点、旧路线残留和git diff --check。成功临时产物清理。
- [x] T5 独立审查与本地提交：按executing-plans要求进行一次独立审查，修正任务范围内问题，测试通过后仅本地commit并报告hash。不发布。

## 来源

- https://www.city-kirishima.jp/kikaku/kurashi/kotsukikan/bus/documents/20261001citybus.pdf
- https://www.takasaki-kankobus.com/files/daiajingu.pdf
- https://www.city-kirishima.jp/kirikan/kanko/bus/kirishimajingubus.html
- https://www.city-kirishima.jp/kirikan/kanko/leisure/busitinitijyousyaken.html
- https://www.jrkyushu-timetable.jp/sp/2612/0006/00066501.html?d=20261208&t=2894700

## 执行记录

前置状态：origin/main为575326a；主目录fix/farm-return-bus-stop保留此前已授权的未提交站牌修正，相关检查曾208项通过。新feature分支继承这些相关改动，未使用旧重构worktree。旧站牌计划中的发布步骤由本次“先本地更新”边界覆盖。

T1/T2：新单元测试因bus-ticket不被保存而RED；DOM因旧路线、缺购票入口及旧8项进度而RED（6项失败），实施与构建后第三天13/13通过。未为纯文案新增单元镜像测试。

T4：完整npm test通过，42项unit、85项DOM integration、84项Playwright，共211项；git diff --check通过。查看320/390px首页、购票面板、Access站牌截图，未发现横向溢出。前三天单文件离线与旧清单兼容通过；index/day-two构建产物未改变。

T5：独立review_day_three_access审查通过，无Critical/Important/Minor；独立复跑13项model+DOM全部通过，diff检查通过。本次保留feature分支，仅本地提交；未push、未建PR、未发布。
