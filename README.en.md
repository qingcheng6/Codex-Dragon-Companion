# Codex Dragon Companion

[简体中文](README.md) · [Download](https://github.com/qingcheng6/Codex-Dragon-Companion/releases/latest) · [Release notes](RELEASE_NOTES.md) · [Attribution](PROVENANCE.md) · [Report an issue](https://github.com/qingcheng6/Codex-Dragon-Companion/issues)

A desktop pet that follows the Codex window. Click it to see the remaining **5-hour and weekly subscription quotas**, reset countdowns, and progress bars. Click the blank part of the bubble for a random line, then click the line to return. API balance and observed usage are available in a separate display mode.

A clean install uses the dark theme and subscription quota view. The 5-hour heading and number use the Candy marquee preset. The weekly number uses Monochrome. Open **Quota & bubbles**. Select a field in the list or the live preview. Edit the master style or turn off inheritance for an individual module. Missing snapshots use labeled samples. Stale quotas appear gray. Save commits the draft, and Cancel or Esc discards it. The app also supports a light theme, Chinese/English, and standalone desktop mode.

## Installation

Download **Codex-Dragon-Companion-v0.4.2.zip** and its **.sha256** file from [Releases](https://github.com/qingcheng6/Codex-Dragon-Companion/releases/latest). Verify the ZIP checksum and extract the entire archive to a permanent folder. Install Node.js 24+ with npm and the Codex desktop app. Initial setup needs network access to download Electron. The Windows installer also needs a Codex CLI that supports `codex plugin add`.

**Windows.** Verify with `Get-FileHash -Algorithm SHA256 .\Codex-Dragon-Companion-v0.4.2.zip`. Open the extracted `api-balance-whale` folder and run **Install.cmd**. For a preflight check, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-package.ps1 -CheckOnly` there first. Open Codex and start a new chat after installing. Use the tray icon or **Ctrl+Alt+W** to show the pet. Run **Rollback.cmd** to undo this installation using its local receipt.

**macOS.** Verify with `shasum -a 256 Codex-Dragon-Companion-v0.4.2.zip`. Install Xcode Command Line Tools, then run `node scripts/install-macos.mjs` from the extracted folder. Follow the accessibility permission, verification, and rollback steps in the [macOS guide](docs/MACOS.md). This release has not been tested on Mac hardware. The macOS installer sets up the desktop component and LaunchAgent.

The plugin ID is `api-balance-whale`. Installation updates previous versions using that ID. Saved preferences take precedence over these defaults.

## Usage and development

Quota values come from local Codex snapshots. If a snapshot is missing, open Codex and wait for a new quota event. Use the API view with your own configured API connection. Observed token counts and cost estimates supplement provider billing records.

Data is stored under `~/.codex/whale-widget` by default. Published packages contain application files and selected interface defaults. Keep live account data and diagnostics private when reporting an issue. Check status with `node scripts/control.mjs status`.

Run `node --test tests/*.test.mjs` with Node.js 24+. Run `python scripts/build-release.py` with Python 3.10+ to build the release archives and checksums. Code is [MIT licensed](LICENSE). See [provenance](PROVENANCE.md) and [third-party notices](THIRD_PARTY_NOTICES.md) for credit and media licensing.

The single-column menu shows 14 rows in subscription mode and adds currency and API settings in API mode. Open Quota & bubbles for the studio, Preferences for language and theme, or the version for diagnostics. Fresh quota values at or below each threshold turn amber. Set a threshold to zero to disable it.

v0.4.2 has 66 bilingual dragon lines. The original six-line set expands automatically. To extend a custom list, select a random phrase in the studio, choose **Add dragon lines** and save. Switch window modes from the tray.
