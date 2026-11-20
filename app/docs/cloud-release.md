# 云端发布

正式地址：https://banlian.flowerymidge4.chatgpt.site/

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
