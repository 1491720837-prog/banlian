# v0.3.2 核验

日期：2026-11-20。

## 全屏交互

Chrome 独立测试浏览器，触摸输入，实际运行本地生产构建。手机 390×844 → 844×390，平板 1194×834。

- 手机横屏自动进入沉浸布局，stage 与 viewport 同为 844×390；导航不显示。两路控制条初始 visibility=hidden，轻点变为 visible，3.8 秒后恢复 hidden。
- 原生全屏按钮实测 document.fullscreenElement 存在，控制条初始隐藏。Escape、退出按钮均可退出；退出后不会马上自动进入横屏沉浸。
- 平板测试中明确模拟 requestFullscreen 和 orientation.lock 拒绝：CSS 全屏仍使 stage 达到 1194×834。方向请求参数为 landscape；这只证明进行了请求，不表示 Safari 必定允许锁定。
- 两路 video 的 DOM 标识在进入/退出和控制条浮现前后保持不变；不是销毁重建视频。
- 浮层内倍速仍可设置 1.5，播放队列打开后不会因控制条定时器消失。小窗移除重复顶部工具栏，保留触摸拖动和双指缩放。
- 截图：output/playwright/v032-phone-fullscreen-hidden.png、v032-phone-fullscreen-controls.png、v032-ipad-fallback-hidden.png、v032-ipad-fallback-controls.png。

以上是 Chrome 视口/功能测试；iPad Safari 与安卓真机自动转向、地址栏收起行为仍依赖设备能力，不能以模拟失败测试替代真机测试。

26 项自动检查通过，生产构建完成。本地三个 B 站样本的真实元信息、封面、MP4 Range 206/1024 字节检查通过。

本轮持续播放补测未通过：进入全屏之前，两路视频已出现 readyState=4、paused=false 但 currentTime 持续为 0，进入全屏后仍为 0。芒果样本也复现。该现象与历史 v0.2.0 记录相似，不能用 DOM 不变或 paused=false 宣称持续播放已验收，也不能据此归因于本次全屏切换。截图只是布局证据。需继续在可复现的媒体运行环境与真机验收。

## B 站云端故障

用户在安卓已成功登录页面，但添加与播放均报错。生产日志显示 x/web-interface/view HTTP 412，应用返回 502。补全请求头后的 v0.3.1 仍复现，不能称为已修复。

本版本增加一次公开 WBI 协议兼容尝试和可配置的视频后端；若签名接口同样被拒绝，需要选择另一可访问来源的云端运行环境。未设置 MEDIA_BACKEND_URL/KEY，未把用户电脑作为后端，未扩大网站访问权限。

独立后端转发测试覆盖固定接口、Range、专用服务鉴权、阻止同步接口转发、过滤访客登录/同步凭证、拒绝后端跳转和指向自身。
