# CountAway for Windows

首个 Windows 桌面伴侣版本，采用 Tauri 2 独立打包，不是 Android APK 的简单改名。

## 当前实现
- 创建、编辑、搜索、删除日子
- 未来日期倒数、过去日期正数
- 备注和图标
- 深色/浅色主题
- 本机保存
- JSON 手动导入、导出

## 当前不包含
Android 桌面小组件、定时通知、周期重复规则、WebDAV 同步。Windows 版数据保存在本机 WebView 用户配置中；卸载或迁移电脑前请先导出 JSON。Android 私有数据库不会自动与 Windows 版共享。

## 本地构建
需要 Windows 10/11、Node.js 20+、Rust stable、Visual Studio C++ Build Tools 和 Windows SDK。

```powershell
cd desktop
npm install
npm run tauri build
```

安装包位于 `src-tauri/target/release/bundle/`，包含 NSIS EXE 和 MSI。
