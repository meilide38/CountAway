# CountAway

<p align="center">
  <img src="docs/assets/branding/countaway.png" alt="CountAway" width="220" />
</p>

<p align="center">
  <strong>简洁的 Android 倒数日应用</strong><br />
  <sub>倒数 · 正数 · 提醒 · 桌面小组件</sub>
</p>

<p align="center">
  <a href="https://github.com/meilide38/CountAway/releases"><img src="https://img.shields.io/badge/下载-GitHub%20Releases-181717?style=for-the-badge&logo=github&logoColor=white" alt="下载 CountAway" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-4C9A73?style=for-the-badge" alt="Apache 2.0" /></a>
</p>

<p align="center">
  <sub>本地优先 · 无需账号 · 无广告 · 无追踪 &nbsp;·&nbsp; <a href="README.en.md">English</a></sub>
</p>

---

## 简介

CountAway 是一款简洁的 Android 倒数日应用，支持倒数、正数、提醒和桌面小组件。

应用采用本地优先设计，不需要账号、广告或数据追踪。Android 支持通过 WebDAV 上传普通 JSON 备份、保留最近 10 个历史版本，并可在不同设备之间恢复数据。

项目由 [美丽的黑莓项目](https://github.com/meilide38) 维护。

## 功能

- **倒数**：距离未来某一天还有多久，一眼可见。
- **正数**：记录从过去某一天起已经走过的时间。
- **提醒**：为倒数事件设置本地提醒，到点不错过。
- **桌面小组件**：把重要的日子放在桌面上，随时查看。
- **自定义外观**：浅色、深色与跟随系统主题。
- **日历视图**：按月查看所有事件，有事件的日子标圆点，点某天即可查看并编辑。
- **搜索与筛选**：首页即时搜索，并按「全部 / 倒数 / 正数 / 已过去」筛选。
- **数据自主**：本地存储 + JSON 备份，或接入你自己的 WebDAV 服务器。

## 截图

<p align="center">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png" alt="CountAway 首页倒数日列表" width="32%" />
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png" alt="CountAway 倒数事件详情" width="32%" />
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png" alt="CountAway 新建事件" width="32%" />
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png" alt="CountAway 事件提醒设置" width="32%" />
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png" alt="CountAway 桌面小组件" width="32%" />
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/6.png" alt="CountAway 应用设置页面" width="32%" />
</p>

## 下载

前往 [GitHub Releases](https://github.com/meilide38/CountAway/releases) 下载 `CountAway-v<版本>.apk` 并安装（Android 8.0 及以上）。


## 截图

<table>
<tr>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png" alt="CountAway Home in dark mode with countdown and count-up events" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png" alt="CountAway event editor with a timed event" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png" alt="CountAway classic day-widget style configuration" height="265" /></a></td>
</tr>
<tr>
<td align="center"><strong>首页</strong></td>
<td align="center"><strong>事件编辑</strong></td>
<td align="center"><strong>小组件样式</strong></td>
</tr>
<tr>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png" alt="CountAway About screen" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png" alt="CountAway Home in light mode" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/6.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/6.png" alt="CountAway widgets on an Android home screen" height="265" /></a></td>
</tr>
<tr>
<td align="center"><strong>关于</strong></td>
<td align="center"><strong>浅色模式</strong></td>
<td align="center"><strong>桌面小组件</strong></td>
</tr>
</table>

## 隐私

- 无需注册账号，不包含广告、统计或追踪 SDK。
- 事件数据默认保存在本机。
- 网络访问仅用于可选的 WebDAV 备份，应用不会把你的数据同步到开发者运营的服务器。
- Android WebDAV 会保留最多 10 个带时间戳的历史备份，并保留兼容文件 `CountAway-latest.json`；云端文件是明文 JSON。
- WebDAV 备份文件为明文 JSON，请使用 HTTPS 服务端并妥善保管凭据。

完整说明见 [隐私政策](PRIVACY.md)。

## 从源码构建

环境要求：**JDK 17** 与 **Android SDK 36**。

```bash
./gradlew test lint assembleDebug assembleRelease
```

## 反馈与贡献

欢迎提交问题反馈与功能建议，提交前请阅读 [贡献指南](CONTRIBUTING.md)。

## 许可

基于 Santiago Rodriguez / [Caja Personal](https://cajapersonal.org/) 的原始项目继续开发，本项目遵循 [Apache License 2.0](LICENSE) 发布。

<p align="center">
  <sub><a href="https://cajapersonal.org/donate/">支持开发</a> · <a href="https://github.com/meilide38/CountAway">源码</a> · <a href="PRIVACY.md">隐私政策</a> · <a href="README.en.md">English</a></sub>
</p>
