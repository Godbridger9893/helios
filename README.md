# HELIOS 2.4

Everything for HELIOS in one folder: the app for every desktop computer, the website, the film and the source code.

| Folder or file | What it is |
|---|---|
| `release/` | The installers: Mac `.dmg` (made on your Mac when you publish), Windows setup `.exe`, Linux `.AppImage` and `.deb` (x64 and ARM for each), plus the film and the source. The Mac `.zip` files are what the `.dmg` files are made from. |
| `helios-ui/` | The website, live at https://helios-ui-app.vercel.app |
| `video/` | The 60-second film. |
| `source/` | The app's source code. |
| `Publish HELIOS.command` | Double-click to publish: downloads to the GitHub release, website to Vercel. |

## Publish

Double-click **Publish HELIOS.command**. It signs the Mac apps, uploads the eight downloads to the release at github.com/Godbridger9893/helios (tag `v2.4.0`), points the website's download buttons at them, deploys the site to Vercel and checks every link. GitHub has no bandwidth cap for release downloads, unlike Vercel's free file storage, which suspended the old download store.

## Installing and quitting

- **Mac:** open the `.dmg` and drag HELIOS onto Applications.
- **Windows:** run the setup `.exe`. It adds Start menu and desktop shortcuts, a "Quit HELIOS" shortcut, and an uninstaller in Settings › Apps.
- **Linux:** run the `.AppImage`, or `sudo apt install ./HELIOS-linux-x64.deb`.
- **Quit HELIOS** with the red **Quit HELIOS** button at the bottom of the sidebar, the power button at the top right, ⌘Q / Ctrl+Q while it's open, "Quit HELIOS" in the command bar, or the tray menu. `Quit HELIOS.command` in the folder above quits it on this Mac too.

## Face Unlock (since 2.2)

Open HELIOS and click **Face Unlock** in the sidebar.

1. **Set up my face.** Look at the camera and turn your head slowly while the five dots fill in. About 20 seconds.
2. **Try it.** Shows exactly what the lock screen would do, with a live match score.
3. Follow the setup steps for your computer, then press **Lock now and look at the camera**.

How it unlocks on each system:

- **Mac.** macOS doesn't let other apps sign you in, so HELIOS types your password for you once it sees your face. Save the password in Face Unlock; it is checked against your account and stored encrypted in your Keychain. Give HELIOS **Camera** and **Accessibility** access when asked, and press **Test typing** once so macOS lets it type. If HELIOS can't get in after two tries it stops, so it never keeps entering your password.
- **Linux.** HELIOS unlocks your session through the session manager (`loginctl`). No password is stored. For face login at the login screen and for `sudo`, use the **Install** button for the Howdy module.
- **Windows.** Windows only lets Windows Hello open its lock screen. Face Unlock opens the Windows Hello setup for you, and HELIOS's own face model handles **Lock when I walk away**.

Settings: how long to keep looking after the screen locks, Quick or Strict (Strict also asks for a blink), walk-away lock, learning new light over time, the screen glowing to light your face in the dark, and which camera to use.

Everything runs offline. Your face is kept as numbers, not pictures, encrypted on your computer. Nothing is uploaded.

Face Unlock is a convenience, like a smart lock on a front door. It checks for a live face and rejects photos, but a good enough video of you could still fool a camera. Keep a strong password.

## Note after updating on a Mac

Each new version is a new app as far as macOS is concerned, so you may need to allow Camera and Accessibility for HELIOS again in System Settings › Privacy & Security.

## Open-source software

HELIOS uses open-source components. Their notices are in `THIRD-PARTY-NOTICES.txt` inside the app and in the source folder.
