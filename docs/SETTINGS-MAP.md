# 设置与数据边界

| 内容 | 写入入口 | 持久化与读取 |
| --- | --- | --- |
| 订阅或 API 模式 | account-view.js 调用 /api/display-mode | dispatcher.mjs 校验并保存 display-mode.json，前端缓存用于启动 |
| 主题、语言、显示币种 | theme.js、i18n.js、money.js | 渲染进程 localStorage，ui-state.json 用于恢复 |
| 额度倒计时与动效 | account-view.js | dshw-quota-reset-format、dshw-quota-motion |
| 模块样式、点击序列、展示方式 | bubble-editor.js → WhaleApi.bubbles | GET / PUT /api/v1/bubbles/style，按 expectedRevision 一次写入 .dshw-bubble.json |
| 样式兼容 | runtime/bubble-style.mjs | styles.schemaVersion 为 1，styles.master 与 styles.modules[uid] 分开。旧 dshw-quota-module-styles 仅迁移读取，dshw-bubble-presentation 作为旧版回退 |
| 图片与角色 | whale-widget.js 的编辑器 | widget-host.mjs 校验保存，气泡使用版本冲突检查 |
| 手感与音效偏好 | preferences-v3.js | dshw-v3-feedback，音频资源由宿主管理 |
| API 连接 | client.js 调用 /api/config | config.mjs 校验，凭据用环境变量名引用 |

外观设置由 UiStateStore 统一写入带 schemaVersion 的 settings.json。首次保存或正常退出时从旧快照迁移，保留 ui-state.json 兼容副本。遇到损坏文件或未来版本时，保留原文件。/api/v1/settings 提供已校验的外观设置读取接口。

维护时区分恢复副本与原始设置。升级保留现有键和文件，避免让旧版回滚时丢失偏好。仪表盘移动原有菜单控件并保留事件处理器，角色和气泡编辑器仍依赖原挂件脚本。

额度气泡、仪表盘和用量窗口通过 api.js 合并并发读取。会话监听和历史回填共用 quota.mjs。监听线程只发送归一化的额度窗口，历史统计缓存与最新额度分开管理。每次读取重新判定过期状态，登录边界变化时清空内存中的额度。金额账本沿用独立的计量路径。

## v0.4.3 菜单

菜单默认宽 284px，缩小角色后下次打开菜单时可收窄到 240px。首页保留泡泡样式、角色、音量大小、API 设置、其他和用量详情。点击「泡泡样式」打开工作台，点击齿轮切换主题和语言，点击版本号查看诊断。角色和音量行的＋用于导入。

「其他」默认收起，展开后有 14 行。音效开关可分别控制按下、松开、完成和取消事件。订阅模式提供额度详情，API 模式提供币种汇率。用方向键上下移动，向右展开，Esc 逐层返回。窗口模式在托盘中切换。

五小时和每周额度可分别设置低余量阈值，有效快照的余量低于或等于阈值时，首页提示余量偏低，详情用琥珀色标出数字。设为 0 可关闭对应提示。倒计时表示重置时间，不预测何时耗尽。上下键在菜单行间移动，Esc 返回或关闭。

工作台保存时写入 phraseEdition，保留用户词库和模块样式。
