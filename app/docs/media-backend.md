# 可切换的云端视频后端

用途：当 Sites 云端出口持续收到来源平台的 HTTP 412 时，视频解析与媒体读取可统一交给另一个常驻云端 Node 服务。手机仍打开原来的 Sites 地址，队列和进度仍保存在 Sites/R2。

状态：v0.3.3 已部署妙搭替代视频服务并接入原 Sites 页面。芒果线上清单与分段通过，B 站仍 HTTP 412。配置存在不等于当前 B 站故障已修好。下面的通用 Node 配置保留为其他独立云服务的部署说明；当前生产使用后文的妙搭配置。

- 后端：使用现有 app/Dockerfile 构建 Node 服务，监听 PORT=8787。配置秘密 MEDIA_BACKEND_KEY，必须为 32 字节随机值的 64 位十六进制表示；API 全部要求 X-Banlian-Relay-Key。该值不可放进前端或 Git。
- Sites：通过平台的秘密环境变量配置相同 MEDIA_BACKEND_KEY，以及固定 HTTPS 根地址 MEDIA_BACKEND_URL。保存并部署后生效。服务不能使用 localhost、局域网地址或 Sites 自己的地址。
- 转发范围：resolve、B 站 playback/stream/cover、Mango playback/cover/HLS 和 direct 媒体接口；不转发 sync，也不发送 Sites 用户 Cookie、Authorization 或账户身份头。
- 媒体和解析都必须走同一后端，以保持来源签名/出口一致；不要只转发 JSON 而把媒体仍交给另一个出口。
- 多实例部署设置秘密 MIAODA_MEDIA_KEY（64 位随机十六进制值），启用跨实例 AES-GCM 临时清单授权；当前妙搭已配置。未设置时，通用本地 Node 才使用进程内临时授权。

部署前应核验候选云端网络能访问用户的三个 B 站样本，返回真实元信息与视频 Range 206。未通过这一检查，不把账号授权、应用创建或容器启动视为修复完成。

## v0.3.3 妙搭配置

已部署 app_17jdxp65jz2。Sites 使用 MEDIA_BACKEND_MODE=miaoda，MEDIA_BACKEND_URL 为发布返回的完整 /app/<app_id> 地址，MEDIA_BACKEND_KEY 为平台 API Key；转发到 /openapi/media，并以 Authorization: Bearer 鉴权。三项运行配置均为 Sites 秘密变量。

代码模板保存在根目录 deploy/miaoda/；在已初始化的妙搭工程执行 node app/scripts/prepare-miaoda-media.mjs <工程路径>，同步模块、规范文档并打包共享 Node 适配器。打包后的 runtime.cjs 由 Nest 资产配置复制；前端入口、平台 bootstrap 和 ViewModule 均未修改。平台工程位于被 Git 忽略的 .deploy/，避免提交本地凭证。源模块和生成脚本进入 GitHub 管理。

该后端的芒果来源已通过线上清单/分段检查，B 站仍 HTTP 412。不能因为已设置 MEDIA_BACKEND_URL 就宣称 B 站恢复。
