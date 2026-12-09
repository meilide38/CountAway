# CountAway

<p align="center">
  <img src="docs/assets/branding/countaway.png" alt="CountAway" width="220" />
</p>

<p align="center">
  <strong>A simple, offline-first countdown and milestone tracker for Android and Windows.</strong>
</p>

<p align="center">
  Count down to what is next. Count up from what matters. Keep your dates close, without an account or a subscription.
</p>

<p align="center">
  <a href="https://github.com/meilide38/CountAway/releases"><img src="https://img.shields.io/badge/Download-GitHub%20Releases-181717?style=for-the-badge&logo=github&logoColor=white" alt="Download from GitHub Releases" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-4C9A73?style=for-the-badge" alt="Apache 2.0 license" /></a>
</p>

<p align="center">
  <sub>Android · Windows x64 · Local-first · No account · No ads · No analytics</sub>
</p>

---

## What is CountAway?

CountAway helps you keep track of dates that matter: upcoming plans, birthdays, anniversaries, personal milestones, and everything in between.

- **Count down** to a future date.
- **Count up** from a date in the past.
- **Add an optional time** to see a live hours, minutes, and seconds counter.
- **Put events on your home screen** with configurable widgets.
- **Keep your data under your control** with local storage, file backups, or an optional WebDAV server.

The app is designed to stay out of the way: add a date, choose how to display it, and get on with your day.

## Features

| Feature | Android | Windows |
| --- |:---:|:---:|
| Countdown and count-up events | ✓ | ✓ |
| Optional event times | ✓ | ✓ |
| Weekly, monthly, and yearly recurrence | ✓ | ✓ |
| Search and event filtering | ✓ | ✓ |
| Light, dark, and system themes | ✓ | ✓ |
| English, Español, and Català | ✓ | ✓ |
| JSON import and export | ✓ | ✓ |
| WebDAV backup and restore | ✓ | ✓ |
| Home-screen widgets | ✓ | — |
| Local event reminders | ✓ | — |
| Windows launch-at-login | — | ✓ |
| Installer and portable executable | — | ✓ |

### Android

- **Two widget types:** classic day-count widgets and a live-hours widget for timed events.
- **Widget customization:** choose from nine backgrounds and preview a widget before adding it.
- **Smart widgets:** fixed widgets support countdowns and count-ups; the “Next countdown” widget follows the nearest upcoming event.
- **Local reminders:** optional notifications for countdown events.
- **Sharing:** create a shareable event card, or share the full text for exceptionally long titles.
- **Automatic local backups:** opt in to verified JSON backups in Downloads/CountAway (Android 10+) or choose another folder.

### Windows desktop

The Windows x64 app is in [desktop/](desktop/).

| Download | Description |
| --- | --- |
| `CountAway-Setup-<version>.exe` | Installer with Start menu and desktop shortcuts |
| `CountAway-<version>-portable.exe` | Portable executable; no installation required |

Desktop features include search, filters, themes, bilingual interface, launch-at-login, JSON import/export, and WebDAV backup and restore.

## Android screenshots

<table>
<tr>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png" alt="CountAway Home in dark mode with countdown and count-up events" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png" alt="CountAway event editor with a timed event" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png" alt="CountAway classic day-widget style configuration" height="265" /></a></td>
</tr>
<tr>
<td align="center"><strong>Home</strong></td>
<td align="center"><strong>Event editor</strong></td>
<td align="center"><strong>Widget styles</strong></td>
</tr>
<tr>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png" alt="CountAway About screen" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png" alt="CountAway Home in light mode" height="265" /></a></td>
<td align="center" valign="bottom"><a href="fastlane/metadata/android/en-US/images/phoneScreenshots/6.png"><img src="fastlane/metadata/android/en-US/images/phoneScreenshots/6.png" alt="CountAway widgets on an Android home screen" height="265" /></a></td>
</tr>
<tr>
<td align="center"><strong>About</strong></td>
<td align="center"><strong>Light mode</strong></td>
<td align="center"><strong>Home widgets</strong></td>
</tr>
</table>

## Data, backups, and privacy

CountAway does not require an account and does not include advertising, analytics, or tracking SDKs. Event data is stored locally by default.

**Network access is used for optional WebDAV backup.** CountAway does not silently sync your events to a developer-operated cloud service.

### Backup options

- **Manual JSON export/import:** move your events between devices or keep your own copy.
- **Android automatic file backups:** opt in and save verified backup files to Downloads/CountAway or a folder you select. These files are not encrypted by CountAway.
- **WebDAV:** connect your own server. Android keeps the latest 10 timestamped JSON backups and a compatible `CountAway-latest.json` copy; the home screen shows upload/restore status and errors. Provider presets include Nextcloud, Nutstore, Koofr, and pCloud. Backups contain event data in plain JSON, so access to the server or files means access to your event titles and dates.

Android stores WebDAV credentials encrypted with AES-GCM using Android Keystore and only accepts HTTPS server URLs. On Windows, the app uses Electron `safeStorage` when available; if the operating system does not provide encryption, the current fallback is Base64 encoding, which is **not encryption**. Use an HTTPS WebDAV endpoint, especially on untrusted networks.

For the full details, see the [Privacy Policy](PRIVACY.md).

## Data compatibility

Android and Windows use the same event backup format (**schema version 8**). Export a JSON file from one platform and import it on the other.

- Android events can be imported into the Windows app.
- Windows events can be imported into Android.
- During WebDAV restore, choose whether to merge the downloaded events or replace the current list.
- Android WebDAV retains up to ten timestamped backup versions in addition to the latest-backup compatibility file.

## Download

Open [GitHub Releases](https://github.com/meilide38/CountAway/releases) and choose the build for your device:

- **Android:** `CountAway-v<version>.apk`
- **Windows installer:** `CountAway-Setup-<version>.exe`
- **Windows portable:** `CountAway-<version>-portable.exe`

Android releases are signed with a persistent release key so that compatible future releases can be installed as updates. Verify downloaded files with the accompanying SHA-256 checksum when one is provided.

## Build from source

### Android

Requirements: **JDK 17** and **Android SDK 36**.

```bash
./gradlew test lint assembleDebug assembleDebugAndroidTest assembleRelease
```

### Windows desktop

Requirements: **Node.js 20+** and npm.

```bash
cd desktop
npm install
npm test
npm run dist
```

The Windows build produces an installer and a portable executable in `desktop/dist/`.

Release and store preparation notes are available in:

- [Android release guide](docs/RELEASING.md)
- [Google Play preparation](docs/PLAY.md)
- [F-Droid notes](docs/FDROID.md)

## Contributing

Bug reports, translation improvements, and practical feature suggestions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request.

## Credits and license

CountAway is based on the original project by [Santiago Rodriguez / Caja Personal](https://cajapersonal.org/). This repository contains further development for the Android and Windows builds.

Released under the [Apache License 2.0](LICENSE).

<p align="center">
  <a href="https://cajapersonal.org/">Caja Personal</a> ·
  <a href="https://github.com/meilide38/CountAway">Source code</a> ·
  <a href="PRIVACY.md">Privacy Policy</a>
</p>
