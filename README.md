# Codex Dragon Companion · GPT小龙娘

[English](README.en.md) · [下载安装包](https://github.com/qingcheng6/Codex-Dragon-Companion/releases/latest) · [版本说明](RELEASE_NOTES.md) · [来源与许可](PROVENANCE.md) · [反馈问题](https://github.com/qingcheng6/Codex-Dragon-Companion/issues)

<img src="assets/gpt-icon.png" width="112" height="112" alt="GPT小龙娘">

跟随 Codex 窗口的桌面小龙娘。点击角色就能看到 **5 小时和每周剩余额度**、重置倒计时与剩余进度。也可以切换到 API 余额视图，查看已观测用量。

- 首次启动默认使用深色主题、订阅额度气泡和倒计时。5 小时标题及百分比使用「糖果」渐变，每周百分比使用「墨韵黑白」。
- 点击额度气泡的空白处显示随机语句。再点语句回到额度。
- 支持浅色主题、简体中文与 English。泡泡系统可以编辑序列，并逐项设置字体、字号、纯色或跑马灯渐变。
- 支持跟随 Codex 或独立显示，保留角色、音效、本地工坊与 API 模式。

打开 **菜单 → 泡泡样式**，即可进入泡泡工作台。预览固定在中央，序列和属性可以独立滚动。窄窗口会把预览放在两栏上方。

## 下载和安装

从 [Releases](https://github.com/qingcheng6/Codex-Dragon-Companion/releases/latest) 下载 **Codex-Dragon-Companion-v0.4.3.zip** 及同名 **.sha256**，把 ZIP 完整解压到固定目录。带有 `-source.zip` 后缀的是含测试的源码包。

需要 Codex 桌面应用、**Node.js 24+（含 npm）**及首次下载 Electron 的网络。Windows 完整安装还需要支持 `codex plugin add` 的 Codex CLI。可用 `node -v`、`npm -v` 和 `codex plugin add --help` 检查。内部插件 ID 为 `api-balance-whale`，装过使用相同 ID 的小鲸鱼或 GPT小龙娘时，本安装会更新现有插件，已保存的设置优先于新默认值。

### Windows

1. 校验下载。在 ZIP 所在目录运行下方命令，检查哈希是否与 `.sha256` 的第一列一致。
2. 打开解压后的 `api-balance-whale` 文件夹，双击 **Install.cmd** 或 **安装插件.cmd**。也可以先在这个目录执行下面的依赖检查，再执行安装命令。
3. 打开 Codex 并新建聊天，让应用加载技能与工具。挂件随 Codex 出现，也可从托盘显示或切换独立模式。默认显示快捷键为 **Ctrl+Alt+W**。

```powershell
Get-FileHash -Algorithm SHA256 .\Codex-Dragon-Companion-v0.4.3.zip
# 在解压后的 api-balance-whale 目录运行
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-package.ps1 -CheckOnly
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-package.ps1
```

安装器会为原有安装创建本机备份。若此前主动隐藏或停用了跟随，安装会尊重该状态。要启用跟随，可运行安装脚本并加 `-Resume`。如需撤销本次安装，在解压目录运行 **Rollback.cmd**，并保留安装时生成的本机回执。

### macOS

1. 运行 `shasum -a 256 Codex-Dragon-Companion-v0.4.3.zip` 并比对校验文件，再完整解压。
2. 安装支持 `swift` 的 Xcode Command Line Tools。进入解压后的 `api-balance-whale` 目录，运行 `node scripts/install-macos.mjs`，也可打开 **安装 Mac 自动跟随.command**。
3. 按系统提示在「系统设置 → 隐私与安全性 → 辅助功能」为说明中指定的应用授权，然后打开 Codex。详细授权、诊断和回滚步骤见 [macOS 安装文档](docs/MACOS.md)。

Mac 脚本安装桌面组件和 LaunchAgent。当前版本的 Mac 安装未做实机验收。

Windows 升级时，安装器会在停止挂件前检查桌面依赖。已安装且版本匹配的 Electron 可以复用。首次安装请准备带 npm 的 Node.js 24 或更新版本。

## v0.4.3 紧凑菜单

刷新、设置和展开箭头采用统一的线条图标。紫色轨道显示滑块当前值，键盘焦点有清晰轮廓。

菜单默认宽 284px，缩小角色后下次打开菜单时可收窄到 240px。首页保留泡泡样式、角色、音量大小、API 设置、其他和用量详情。点击「泡泡样式」打开工作台，点击齿轮切换主题和语言，点击版本号查看诊断。角色和音量行的＋用于导入。

「其他」默认收起，展开后有 14 行。音效开关可分别控制按下、松开、完成和取消事件。订阅模式提供额度详情，API 模式提供币种汇率。用方向键上下移动，向右展开，Esc 逐层返回。窗口模式在托盘中切换。

五小时和每周额度可分别设置低余量阈值，有效快照的余量低于或等于阈值时，首页提示余量偏低，详情用琥珀色标出数字。设为 0 可关闭对应提示。倒计时表示重置时间，不预测何时耗尽。上下键在菜单行间移动，Esc 返回或关闭。

371 项 Node 测试和 7 组浏览器测试通过，包括 58 项布局检查。未在 macOS 真机上验证，未做系统托盘人工点击和真实账户计费测试。

参考 [小克桌宠](https://github.com/aklnaaw/dsh-xiaoke-widget) 的角色化短句设计，小龙娘现在有 66 条中英双语一言。点击额度气泡空白处随机显示一句，点文字回到额度。保留原版六条的词库会自动补充新句子。自定义词库可以在工作台选中一条随机语句，点击「补充小龙一言」，预览后保存。新增语句沿用主样式，也可以单独调整。

## 日常使用

- **切换主题和配色**：打开小龙娘菜单 → 其他 → 偏好设置。在「泡泡样式」中选择「主样式」统一设置字体、字号、文字配色和底色。
- **单独调整一个字段**：在序列或预览中点选标题、百分比、重置时间或短语，取消「继承主样式」即可单独调整。重新勾选就会跟随主样式。
- **确认效果**：工作台优先使用本机额度快照。缺少快照时预览标注「示例」，过期额度会变灰。点击「保存」一起提交序列和样式。「取消」或 Esc 放弃本次草稿。若另一窗口已保存，请重新打开工作台。
- **选择展示方式**：默认模式在额度和随机语句之间切换。要逐步展示图片、链接或多模块组合，请在工作台顶部选择「经典自定义序列」。
- **切换 API 模式**：打开设置，选择 API 余额模式，再填写你自己的接口配置。订阅模式读取本机 Codex 可用额度快照。刚安装或暂无快照时会显示暂无数据，等 Codex 下次记录额度后再查看。
- **排查挂件未出现**：先确认 Codex 窗口可见，再检查系统托盘或快捷键。可在解压目录运行 `node scripts/control.mjs status` 检查本机状态。
- **停用与回滚**：Windows 使用「停用自动跟随.cmd」或「回滚本次安装.cmd」。macOS 见 [macOS 文档](docs/MACOS.md)。

## 数据、开发与许可

开发前请阅读源码根目录的 `AGENTS.md`。每次任务完成时同步更新本页和交接文档。浏览器测试默认将截图等产物保存在仓库的 `qa-output/` 子目录，macOS 回滚单测使用系统临时目录并在结束后清理。正式构建默认写入 `dist/`，验证打包时可用 `--output` 指定独立目录。

挂件通过本地 IPC 工作。数据默认保存在 `~/.codex/whale-widget`。订阅余量来自本机快照。API 模式中的本机 token 和费用估算用于参考，正式账单以服务提供方为准。公开包只包含程序、公开素材、安装脚本和经过挑选的界面默认值。反馈时请使用脱敏截图，避免公开设置原件或运行目录。

源码可用 Node.js 24+ 运行 `node --test tests/*.test.mjs`。用 Python 3.10+ 运行 `python scripts/build-release.py` 生成发布包和校验文件。代码沿用 [MIT](LICENSE)，保留 [GPT小龙娘](https://github.com/Yang-huai406/GPT-Dragon-Girl) 与 [上游小鲸鱼](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget) 的署名。图像、动图及音效的来源与许可范围见 [来源与许可](PROVENANCE.md) 和 [第三方声明](THIRD_PARTY_NOTICES.md)。
