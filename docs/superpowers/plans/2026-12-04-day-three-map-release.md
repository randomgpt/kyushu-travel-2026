# 第三天地点核验与发布计划

用户已确认1ad6103页面，要求逐个确认Google Maps实际打开位置，无误后直接发布。保留已确认行程及班次，不建worktree；允许本次修正、commit、push、PR、检查通过后合并和Pages发布。

## 地点核验

- [x] 从成品HTML实际点击八个地点和步行入口，读取Google Maps返回的设施、地址和分类，并与官方地址/站牌图核对。
- [x] 修正模糊搜索，使用实际Google条目的query_place_id：丸尾3 `ChIJg2XecbAbPzURbEAKwV4kbhs`；あかまつ荘前巴士站 `ChIJXV2l1PsbPzURFVzqBrJtTP8`；宫崎站 `ChIJk1CxxVy3ODURccuxu1hoxa8`。复测确认直接打开对应设施。
- [x] 牧场站保留已核实坐标31.844468,130.876844；核对从牧场步行去站牌的终点。具体候车道路侧仍按现场方向确认，不冒称已完成现场勘查。
- [x] 独立单元测试任务：运行现有unit suite验证无业务行为回归，不为静态地名新增镜像单元测试。
- [x] 独立集成测试任务：先RED验证输出URL绑定正确Place ID、真实按钮打开对应外链；修正后GREEN，并运行完整npm test。

## 发布验证

- [x] 独立审查本次定位修正；diff检查和测试通过后commit。
- [ ] 推送feature/day-three-access-route，创建PR，关联Closes #11及本次用户批准的新定位Issue；云端检查通过后使用gh pr merge --squash --delete-branch。
- [ ] 主目录切回main并pull --ff-only，等待Pages成功；核对线上HTML内容和哈希、手机购票及地点深链。清理本次成功测试临时产物。

## 已确认边界

Google网页实测核验地点与地址，不等同于现场步道路况或实时公交停靠确认。部分地图页面显示受限，但已读取真实地点详情和路线；不将受限地图的空白底图误报为地点已核实。发布等待期间不重复询问授权。

## 发布前核验结果

- 八个地点已从成品HTML实际点击打开Google Maps。寄存点为2459-6、电话0995-57-1588；神宫为2608-5神社；牧场为都城市吉之元町5265-103；JR神宫站为霧島大窪的JR车站。牧场站坐标与Google高崎观光巴士条目Plus code RVVG+QP一致，步行入口终点正确。
- 修正后复测：丸尾3、霧島神宮（バス停）、宮崎駅均直接返回对应设施，不再显示候选列表。站牌位置另与官方丸尾③及あかまつ荘前案内图对照；10月1日起神宫站牌统一至あかまつ荘前的观光协会公告交叉验证。
- 寄存点到牧场Google步行参考2.5公里、37分钟；原60—75分钟缓冲保留。牧场到公路站点入口参考85米、1分钟，不用该入口点估算替代园内到站的15分钟余量。
- RED：新增DOM测试在旧链接缺少Place ID时失败；GREEN：单元与DOM14/14。完整npm test：42项unit、86项DOM integration、85项Playwright，共213项通过；独立审查通过，src/dist同步且diff检查通过。
- 用户批准创建Issue #12，PR将通过Closes #11与Closes #12自动关联关闭。发布操作及最终状态以PR与Actions记录为准。
