# AGENTS.md

## 每次交付

每次任务结束前同步更新本仓库的 `README.md` 和 `AGENTS.md`，包括维护、清理和文档任务。README 说明用户或开发者需要知道的变化，交接记录写明日期、变更范围、实际验证结果和待办。不要将本机路径、账号或私有配置写进交接文档。

验证构建请用 `python scripts/build-release.py --output <临时目录>`，避免覆盖已发布的同版本文件。交接文档随源码包分发，安装包不包含交接文档。架构诊断与泡泡编辑工作台设计稿仅作本地参考。

## 最近交接 · 2026-12-14

v0.4.3 采用六行首页，其他折叠区按账号展示 14 行。dashboard.js 复用原控件，preferences-v3.js 保存四个声音事件的独立开关。测试覆盖 240 / 284px、中英文、折叠、键盘、滑块对齐。发布版统一线条图标、滑轨填充和键盘焦点。图标按钮的无障碍标签由语言绑定维护，检查时需覆盖中英文和两种主题。dashboard.js 组合原生行，menu-panels.js 管理子页与返回，account-view.js 管理偏好草稿。低余量阈值由 /api/v1/quota-alerts 保存。保留旧六条默认一言的自动扩充，自定义列表仅手动追加。桌面夹具已更新选择器并通过语法检查，待原生交互回归。

371 项 Node 测试和 7 组浏览器测试通过，包括 58 项布局检查。未在 macOS 真机上验证，未做系统托盘人工点击和真实账户计费测试。

## 上一版交接

v0.4.0 将样式和序列统一到泡泡工作台，保留旧配置供回退。工作台启动时收起菜单，单一预览常驻，窄窗口改为上方预览。老的菜单浮层代码仍有其他接口引用，后续清理前需逐项核查。

安装器在替换文件前检查桌面依赖，Windows 可复用版本匹配的 Electron。

验证覆盖 371 项 Node 测试和浏览器工作台专项，包括六项双向选中、主样式、继承、保存与取消、重开、冲突、GIF 节点、缺失及过期快照。浏览器测试使用隔离数据，未验收 macOS 实机或真实账户。运行浏览器用例时可通过 WHALE_PLAYWRIGHT_ROOT 和 WHALE_BROWSER_EXECUTABLE 指定 Playwright 与浏览器。

## 项目

跟随 Codex 桌面窗口的透明挂件。主视图是 **5 小时与每周额度剩余 + 重置时间**；次要是本机 token 与 API 余额；附角色、气泡、音效、素材工坊。

## Codex 语义优先

- DSH 的用量是**可加的钱**；Codex 订阅的用量是**不可加的比例**（窗口已用 % + 重置时刻）。不要互相换算。
- 主指标只有三个：**余量、新鲜度、时间**（多久重置 / 按速率多久耗尽）。
- 订阅额度**没有刷新接口**：数据只在 Codex 产生新快照时变化。不要给它做刷新按钮。
- 金额、峰谷、余额预警只属 API 模式；订阅模式下隐藏，不要混排。

## 架构事实（不读三个以上文件就看不出来的部分）

- **两套 UI 引擎并存**：`desktop/ui/*` 与 `assets/whale-widget.js`（由 `lib/widget-host.mjs` 以 `/dsh-whale/widget.js` 注入）。收敛方向是 `desktop/ui` 唯一；**新功能只写 `desktop/ui`**，旧前端只作迁移参考。
- **额度解析唯一入口**：`runtime/quota.mjs`（`quotaWindows` / `mergeQuotaWindows`）。`session-monitor` 与 `insights` 共用它，禁止另写解析。
- **前端请求唯一入口**：`desktop/ui/api.js`（合并并发、统一错误）。禁止各面板自行 `fetch`。
- **外观存储**：`desktop/appearance-settings.cjs` + `settings.json`（`schemaVersion:1`），键名沿用历史 `dshw-*`；迁移只读不删旧文件。
- **路由**：`runtime/dispatcher.mjs` 手写路由 + `widget-host` 的 `/dsh-whale/*`。新接口用 `/api/v1`，不要往旧前缀加东西。
- **编辑入口**：设置 → 额度与气泡 → 编辑内容。由 `desktop/ui/bubble-editor.js` 管理草稿，`style-preview.js` 管理唯一舞台，`runtime/bubble-style.mjs` 负责样式迁移和标识。

## 额度对象字段契约

```json
{ "key": "5h", "label": "5 小时", "windowDurationMins": 300,
  "usedPercent": 62.4, "remainingPercent": 37.6,
  "resetsAt": 1765670400000, "observedAt": 1765660000000,
  "freshness": "live" | "stale", "source": "codex" }
```

- 窗口用 `key`（`5h` / `week`）；不要写死 300 / 10080 做判断。
- `freshness` 由后端判定：`observedAt` 超 15 分钟，或 `resetsAt` 已过，即 `stale`。
- 同一窗口冲突时取"已用更高、重置更早"，且与到达顺序无关。

## 气泡与编辑契约

1. **样式属于 bubble 域**，不是 appearance：`master`（泡泡级默认）+ `modules[uid].style`（模块级覆盖）。不要再往 appearance schema 加样式键。
2. **每个模块必须有稳定 uid**，渲染时写 `data-module-uid`。禁止用文本、位置或 `period + '-label'` 拼样式键（改一个字就丢样式）。
3. 优先级：**模块覆盖 > 主样式 > 内置默认**；模块默认「继承主样式」，取消继承才出现独立控件。
4. **编辑器是单一工作台**：左侧序列/模块列表 + 中间常驻预览 + 右侧属性。禁止为单个模块弹浮层，禁止"每模块一个预览"。
5. **预览与正式气泡同一渲染路径**：`module-style.js` 的 `blockOf()` + `bubble-layout.js` 的 `observe({preview:true})`。两套渲染是最容易返工的错。
6. **只重绘变化节点**，不要整泡 `replaceChildren()`：会重播 GIF、重置倒计时和提示时间。
7. 预览优先真实 `windows`（来自 `api.js`）；用样本必须在角标写明"示例"，并同样显示 `freshness`。

## API 与 i18n

- 新接口错误结构固定：`{ ok:false, code, message, hint }`；不要把异常统一吞成"操作失败"。
- 静态资源走 `dispatcher` 白名单，新增 UI 文件要同步。
- 文案在 `locales/*.json` 双语维护，缺 key 视为错误；`localizeResponse` 是历史机制，新接口不要用它。

## 界面与窗口（已验证资产）

`render.js`（alpha 命中、按压缩放、镜像）、`bubble-layout.js`（测量与避让）、`main.cjs` + `WindowApi.cs` / `WindowStacking.cs`（透明窗口形状、置顶、跟随）、`visibility.cjs` / surface guard。改内容不改几何；改动前跑对应测试。

## 环境与命令

- Node.js ≥ 24；Windows 安装/回滚脚本用 `powershell.exe`，**不要用 pwsh**。
- 全量测试：`node --test tests/*.test.mjs`
- 单测：`node --test tests/quota-regression.test.mjs`
- 状态：`node scripts/control.mjs status`
- 打包：`python scripts/build-release.py --release-tag vX.Y.Z`
- 版本号同步：`package.json`、`.codex-plugin/plugin.json`、`runtime/paths.mjs` 的 `VERSION`、锁文件、打包默认值和发布文档。

## 禁止

- 不重写视觉层、窗口层、命中测试层来"顺便重构"。
- 不在两套路由或两套 UI 上并行加功能。
- 不把订阅额度换算成金额，不把快照伪装成实时。
- 不在 `localStorage` 新增持久设置项。
- 不删改用户已安装数据（迁移只增不删）。
- 不在未实机验证的平台声称通过（macOS 尤其）。

## 术语

| 词 | 含义 |
|---|---|
| window | 额度窗口：`5h` = 300 分钟，`week` = 10080 分钟 |
| headroom | 余量（`100 - usedPercent`） |
| freshness | 快照新鲜度：`live` / `stale` / `unknown` |
| snapshot | 从会话 `token_count` 事件取得的额度快照 |
| bubble / step / module | 气泡 / 一次点击对应的一屏 / 一屏里的一行内容单元 |
| master / inherit | 泡泡级默认样式 / 模块是否继承它 |
| uid | 模块稳定标识，样式与选中态按它索引 |
