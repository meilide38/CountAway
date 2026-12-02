# CountAway Desktop 1.1.0

## New features
- Windows launch at login, configurable in Settings → General.
- WebDAV backup: test the server connection, back up now, and restore from another device.
- WebDAV backups use the filename `CountAway-latest.json`.
- WebDAV credentials are encrypted and stored locally on this computer.
- Restore asks whether to merge or replace local events.

## Compatibility
- Windows x64 installer and portable executable.
- Uses the same schemaVersion 8 JSON backup format as the Android app.

## Validation
The release workflow runs the automated test suite, builds both Windows EXE packages, verifies the packaged application, and calculates SHA-256 checksums before publishing.
