# 可切换的云端视频后端

用途：当 Sites 云端出口持续收到来源平台的 HTTP 412 时，视频解析与媒体读取可统一交给另一个常驻云端 Node 服务。手机仍打开原来的 Sites 地址，队列和进度仍保存在 Sites/R2。

状态：代码与认证测试已完成；尚未连接其他云端账号或部署替代服务。配置存在不等于当前 B 站故障已修好。

- 后端：使用现有 app/Dockerfile 构建 Node 服务，监听 PORT=8787。配置秘密 MEDIA_BACKEND_KEY，必须为 32 字节随机值的 64 位十六进制表示；API 全部要求 X-Banlian-Relay-Key。该值不可放进前端或 Git。
- Sites：通过平台的秘密环境变量配置相同 MEDIA_BACKEND_KEY，以及固定 HTTPS 根地址 MEDIA_BACKEND_URL。保存并部署后生效。服务不能使用 localhost、局域网地址或 Sites 自己的地址。
- 转发范围：resolve、B 站 playback/stream/cover、Mango playback/cover/HLS 和 direct 媒体接口；不转发 sync，也不发送 Sites 用户 Cookie、Authorization 或账户身份头。
- 媒体和解析都必须走同一后端，以保持来源签名/出口一致；不要只转发 JSON 而把媒体仍交给另一个出口。
- 芒果 Node 适配器当前使用进程内临时清单授权，替代后端先以单实例运行；重启后可通过播放器重试重新解析。多实例部署前需要把该临时授权改为跨实例可验证格式。

部署前应核验候选云端网络能访问用户的三个 B 站样本，返回真实元信息与视频 Range 206。未通过这一检查，不把账号授权、应用创建或容器启动视为修复完成。
