# Design QA · 沉浸播放

final result: blocked (production sources and continuous playback; local fullscreen layout checks passed)

## v0.3.2 最新状态 · 2026-11-20

- 按用户要求，全屏与手机横屏的控制条默认隐藏、点击浮现、3.5 秒收起；视频区域与视口同高，不为进度条预留高度。截图见 `output/playwright/v032-phone-fullscreen-hidden.png`、`v032-phone-fullscreen-controls.png`、`v032-ipad-fallback-hidden.png`、`v032-ipad-fallback-controls.png`，已查看实际截图。
- 原生全屏与明确模拟浏览器拒绝的 CSS 兼容检查均通过；自动方向锁定仍以设备支持为准。
- 当前生产 B 站元信息接口 HTTP 412，添加/播放未修复；不能以布局检查通过替代来源恢复。
- 本轮桌面持续播放补测在全屏之前已时钟停滞，不能宣称连续播放验收。具体记录见 `docs/verification-v032.md`。此前通过记录保留为历史结果。

## v0.3.0 最新状态 · 2026-11-20

- 手机专题选期截图：`output/playwright/v030-mango-phone-picker.png`，平板实际正片与小窗：`v030-mango-ipad-player.png`、`v030-mango-ipad-dual.png`。已查看实际截图，深色/琥珀色、两路独立控制与主次画面保持。
- 本地 Workers + Chrome 中，芒果正片与 B 站课程同时真实推进：107.404→110.407 秒、2.764→5.767 秒，解码帧增加，无错误。该复测通过解除此前本地持续播放检查的阻塞。
- 安卓/iPad 真机有声、云端来源连通性仍单独验收；不把本地结果当作云端或真机通过。

## v0.2.0 历史状态 · 2026-11-20

本次视觉变更以用户最新要求为准：添加页去掉营销/预览卡，直接呈现两个队列与续播小标签；新增手势与独立倍速。旧版「沉浸播放」设计板仍是颜色与播放器结构参考，不再要求恢复已被用户明确移除的添加页布局。

- 最新实现：`output/playwright/v020-mobile-queues.png`、`v020-resume-chip.png`（390×844 CSS px）；`v020-ipad-pinch.png`（1194×834）。截图按 CSS 像素保存，没有设备外框缩放。
- 新旧完整比较：`output/playwright/compare-v020-mobile.png`，左为 v0.1.0 实际添加页，右为本次实际手机队列，同一 390×844 密度。状态不同是用户要求的结构变化，不作为像素误差。
- 五项视觉表面：保持 Noto/PingFang 中文字体与黑体层级；添加页改为紧凑列表、主操作可见；石墨色/琥珀色不变；B 站真实封面保留，未知封面使用明确的视频类型图标；文案采用「我的队列」「加入队列」「继续上次内容」，移除宣传语。
- 双指缩放与倍速控件已在浏览器中检查，排序、续播标签及边界约束有独立证据。
- **当前阻塞项：** 本次自动化环境的持续播放复测没有通过，不能把 paused=false 当作持续播放成功。v0.1.0 对照亦出现媒体时钟停滞，根因未确定。详见 `docs/verification-v020.md`。

此处的 blocked 表示完整播放体验尚未验收；代码按用户要求上传以便审阅和真机试用，不以本报告声称全部功能已验收。

以下是 v0.1.0 的历史视觉检查，历史结论为 passed，不代替本次检查。

通过范围：选定视觉方向的响应式实现、浏览器可见界面与核心交互。不是安卓/iPadOS 真机兼容验收，也不表示逐像素复刻生成图。

## Visual truth and evidence

- Source: `docs/design-reference.png`，用户明确选定的深色「沉浸播放」设计板，1512×1040 像素。
- Implementation: `output/playwright/ipad-final.png`（1194×834 CSS px）、`desktop-final.png`（1512×982）、`mobile-final.png`（390×844）。截图 scale=css，像素密度按 1 处理。
- 竖屏补充：`ipad-portrait.png`，834×1194；手机播放补充：`mobile-player-final.png`。
- 同屏完整比较：`compare-ipad-final.png`、`compare-mobile-final.png`。
- 控件局部比较：`compare-controls-final.png`，直接对照双轨播放、时间、音量入口、换片入口。

源图是包含两个独立屏幕的设计板，没有可验证的真实 CSS viewport。平板区域裁取 x=385,y=204,w=1107,h=804，手机区域裁取 x=20,y=204,w=348,h=805；分别按相同宽度 900 与 390 等比缩放，与实现并排，不拉伸高度。设计板的顶部大标题及装饰不作为应用界面。实际页面增加必要导航与链接识别状态，故不是同高度的逐像素比较。

比较状态：内容与第一节课程均已载入；平板展示课程队列抽屉。实际媒体画面来自视频本身，源图使用封面。内容位置约 15:27，与源图 15:00 的示例值不同；该状态差异不属于设计缺陷。手机展示同一期播客的真实识别结果，标题比设计稿中的缩写长。

## Findings and comparison history

### Iteration 1 — blocked

- [P2] 平板沿用桌面添加侧栏，1194×834 下压缩播放区，底部控制需要不必要滚动。
  - Evidence: `ipad-initial.png`。
  - Fix: 平板范围改用独立的添加/播放视图，横屏导航移至顶栏，控制区与视频高度按可用空间安排。
  - Post-fix: `ipad-landscape.png`，播放器 x=22、宽 1150，无水平溢出。
- [P2] 队列文字与进度标签偏小。
  - Evidence: `compare-ipad.png`、`compare-controls-final.png` 的前期截图检查。
  - Fix: 增大内容/课程标签、时长、换片按钮、队列项目与点击区域；手机大标题调整至 40px。
  - Post-fix: 最终完整图与局部比较图中的控制标签可读。
- [P2] 队列抽屉遮挡右侧换片和音量入口。
  - Evidence: 初版平板打开抽屉时，完整宽度控制条延伸到抽屉下方。
  - Fix: 大屏抽屉打开时为播放控制预留右侧空间；不移动或重建媒体元素。
  - Post-fix: 在 1194×834 下，换内容按钮右边缘为 746，抽屉左边缘为 823，互不遮挡。见最终平板图与控件局部比较图。

### Iteration 2 — passed

重新捕获并打开最终完整图及局部对照，未发现仍需修复的 P0/P1/P2 设计问题。

## Required fidelity surfaces

- **Fonts/typography:** Noto Sans SC / PingFang SC / 系统中文回退，维持粗标题、较轻辅助文字的层级。生成图没有可提取的字体，使用可用字体近似其黑体。平板控制文字增大以支持锻炼时查看；长标题两行或省略，不压缩时间字段。
- **Spacing/layout:** 深色底、手机单列、平板主视频加右上角小窗、右侧队列抽屉、独立双轨控制均保留。为新增来源识别按钮和真实长标题保留正常滚动；手机底部导航有安全区与正文预留空间。平板横屏控制在页面内可见，未出现水平溢出。
- **Colors/tokens:** 背景 #181819，主操作 #ffb044，石墨色次级表面，低对比细分隔。以纯色替代生成图中不稳定的光照纹理，避免影响视频主体；主按钮与换片入口层级清楚。
- **Image fidelity:** 使用用户提供三个视频的真实封面与实际媒体画面，没有用设计板整图替代应用或伪造视频进度。Phosphor 图标用于标准操作，未手绘替代媒体资产。
- **Copy/content:** 使用「内容队列」「课程队列」「换内容」「换课程」「完整原声」等用户确认的概念。学习内容与课程均按类别加入，避免先前原型中分类混淆。播放时间为实测值，不沿用设计稿中的假进度。

## Interactions checked

链接识别和加入、独立暂停/播放、进度拖动、换课程、换内容并切回、自动下一节、队列结束后另一边继续、小窗拖动、画面互换、同步码在独立浏览器 context 中连接并恢复进度。媒体及服务器详细证据见 `docs/verification.md`。

浏览器控制台检查未发现 error/warning；有 React 开发提示。主控件有中文可访问名称、键盘焦点和 reduced-motion 支持。

## Follow-up polish / limits

- [P3] 不同系统中文字体、滚动条与浏览器原生 range 外观略有差异。
- [P3] 全屏、主屏幕安装、安全区和系统字体缩放仍应在实际 Android 与 iPadOS 上确认。
- 手机小窗的紧凑操作区域可以通过放大小窗改善；后续可增加更适合远距离触控的菜单。

## Implementation checklist

- [x] 检查源图与实现，保留并排完整图和局部图。
- [x] 修复平板侧栏布局、控制字号与抽屉遮挡，重新截图确认。
- [x] 核验核心浏览器交互和真实来源播放。
- [x] 将真机与公网部署的未验收项单列，避免将浏览器适配当作系统兼容证明。
