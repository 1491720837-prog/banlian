# 云端发布

正式地址：https://banlian.flowerymidge4.chatgpt.site/

## v0.3.2 历史部署

2026-11-20 18:22（北京时间），Sites 返回 status=succeeded。手机横屏与手机/iPad 全屏控制条更新已发布。

- 源码镜像 commit：c2b9f6e519a79674a5991d4dee5f626939a040f1
- 部署：appgdep_6b001f629b9881919e7ff97007869057
- 版本：appgprj_6b0009cd0bf48191b3e1dbe373a11883~appgver_1e030ace16248191b48f047fc8c96740
- 保持仅本人访问，环境变量版本 1。未配置替代视频后端。

生产 B 站视频信息请求已确认 HTTP 412，添加和播放尚未恢复。本版本提供一次公开 WBI 协议兼容尝试，但尚无生产成功证据。用户已选择飞书妙搭作为替代云端视频后端，等待完成账号授权后继续部署和来源核验。

详细边界见 verification-v032.md。以下为首版历史记录。

2026-11-20 09:02 UTC，Sites 返回 status=succeeded，首次私有发布成功。

- Site：appgprj_6b0009cd0bf48191b3e1dbe373a11883
- 已发布源码镜像 commit：ac24baa813867667b9bee7b0a73f413928596b5c
- 版本：appgprj_6b0009cd0bf48191b3e1dbe373a11883~appgver_11e05fbbafa881918375b4d9f663879b
- 部署：appgdep_6b000c8d51c881918cafbebe412ef356
- 环境变量版本：1（MEDIA_KEY 为秘密变量，未写入仓库）。

## 使用方式

手机和 iPad 打开上述 HTTPS 地址，以创建项目的 ChatGPT 账户登录。访问权限仅限本人。电脑可以关机，移动数据或其他 Wi-Fi 均不依赖开发电脑；视频仍需要联网。

安卓 Chrome 菜单「添加到主屏幕」，iPad Safari「共享 → 添加到主屏幕」。详见 install.md。

## 运行与数据

Cloudflare Worker 承载同源视频解析、Range/HLS 转发、进度同步；R2 保存每个同步空间的 JSON 文件，条件写入防止多设备丢失更新。HLS 媒体授权使用运行时密钥加密，跨 Worker 实例与冷启动仍有效，不依赖电脑或进程内地址表。应用受 Sites 的仅本人访问控制保护。

GitHub 仍是私有源码仓库；Sites 使用单独的托管源码镜像。两者都保留版本记录。本文件是部署后的核验记录，不改变已发布的可执行代码。

## 验证边界

本地真实 Workers 运行时已完成 B 站三个样本的元信息/封面/Range，以及芒果 411 段清单、分段和双视频播放。22 项自动检查通过。详情见 verification-v030.md。

云端部署由平台明确返回成功，生产环境已加载第 1 版秘密变量。首次查阅生产错误日志为空。独立测试浏览器没有本人的 ChatGPT 登录态，无法以发布成功或空日志代替登录后的视频来源网络与同步验收；这些仍需在本人已登录设备检查。未生成或使用绕过登录的 bearer token，也未扩大访问权限。

来源平台可能对云端网络、地域或公开接口有限制；如果设备上出现来源错误，应检查生产日志并修复，不应重新要求用户常开电脑。

## v0.3.3 妙搭迁移

妙搭视频服务 app_17jdxp65jz2 已完成授权、创建、构建和发布；已发布 commit 05748f502a896ba61d40908e2b397979728f9fe2，release 7710211166291791152，状态 finished。芒果实际清单与 Range 分段通过；B 站仍 HTTP 412。详情见 verification-v033.md。

Sites 运行配置已更新至第 2 版，新增秘密 MEDIA_BACKEND_MODE、MEDIA_BACKEND_URL、MEDIA_BACKEND_KEY；原 MEDIA_KEY 保留。2026-11-20 19:18（北京时间）部署成功，已加载这组配置。原页面登录与 R2 进度存储不迁移。

- 源码镜像：8aa201926ad84b44e3bc83f8bccd45857be8bcf4。
- 部署：appgdep_6b002c7f5a688191912e2950904c265b。
- 版本：appgprj_6b0009cd0bf48191b3e1dbe373a11883~appgver_cc04a51d69b88191985f7c1c68cc7efd。
- 妙搭运行：https://xrbpyp9khg.feishuapp.com/app/app_17jdxp65jz2。
- 妙搭管理：https://miaoda.feishu.cn/app/app_17jdxp65jz2。

## v0.3.4 B 站官方嵌入

2026-11-20 19:47（北京时间），原址发布成功。Sites 部署 appgdep_6b003368e4548191a1f24e56ea21e3cd，源码镜像 c0b3cc7a7349857796010351dfdb684b91d4c1a5，环境变量版本 2。

构建与 30 项检查通过。桌面浏览器验证手机尺寸添加完整链接、两路书签输入校验、刷新后传入不同起播秒数、切换课程保留内容播放器，以及全屏下打开书签弹窗。安卓和 iPad 真机的持续双路播放及出声仍待验证。

## v0.3.5 全屏小窗与音量入口

2026-11-20 20:14（北京时间），原址发布成功。Sites 部署 appgdep_6b0039a4bd3c8191a3827f843657f484，源码镜像 a285cbd3839b2f61a075d58c5df915438dc5c8d5，环境变量版本 2。

构建与 30 项检查通过。Chrome 用手机横屏和 iPad 尺寸验证了沉浸模式下的手柄移动、角落缩放、模拟双指缩放，以及 B 站提示和 MP4 的原生音量调节。无登录访问安装清单和图标返回 403，Android 真机安装失败的具体原因尚未确认，私有站点保留 Chrome 的主屏幕快捷方式作为入口。
