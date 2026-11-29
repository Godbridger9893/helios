/* HELIOS site content. Every control listed here exists in the HELIOS app (Mac, Windows, Linux). */
window.HELIOS = {
  domains: [
    { k: "W", name: "Windows", read: "16 zones", line: "Snap any window into place.",
      body: "Dragging windows by hand is the slowest thing most people do all day. HELIOS snaps the window you were using into halves, thirds, quarters or the centre, or sends it to your next display. The snap shortcuts work in every app." },
    { k: "S", name: "Sound", read: "62%", line: "Volume, mute and microphone.",
      body: "One big slider for volume, one switch to mute, one switch to cut the microphone before a call. On Mac and Linux you can switch the output device from the same tile." },
    { k: "D", name: "Display", read: "72%", line: "Brightness and dark mode.",
      body: "Brightness on a real slider, dark mode on a switch, and a button that puts every display to sleep. Hide the Dock or taskbar when you want the whole screen." },
    { k: "F", name: "Files", read: "Shelf: 3", line: "Shelf, clipboard and screenshots.",
      body: "Park files on the shelf while you find where they belong, then drag them out into any app. Copied text is kept in a history you can click to reuse. Screenshots, hidden files and the trash are one press away." },
    { k: "M", name: "Media", read: "Playing", line: "Control whatever is playing.",
      body: "Play, pause and skip whatever is playing, from the control centre or the island at the top of the screen. HELIOS follows Spotify and Music on Mac, any media app on Windows and any MPRIS player on Linux." },
    { k: "N", name: "Network", read: "Wi‑Fi", line: "Wi‑Fi and Bluetooth.",
      body: "Wi‑Fi and Bluetooth on one tile, with the network you are on. On Mac and Linux you can connect and disconnect paired Bluetooth devices from the list." },
    { k: "P", name: "Power", read: "84%", line: "Battery, awake, sleep and lock.",
      body: "See the battery at a glance. Keep the computer awake for 30 minutes, an hour, two hours or until you say. Lock or sleep in one press." },
    { k: "Q", name: "Focus", read: "25:00", line: "Timers, eye breaks and scenes.",
      body: "A focus timer that counts down in the island, reminders to rest your eyes every 20 minutes, and six scenes that change several controls at once." }
  ],
  atlas: {
    W: [["L", "Left half", "Snap the window to the left half of its display."], ["R", "Right half", "Snap the window to the right half."], ["T", "Top half", "Snap the window to the top half."], ["B", "Bottom half", "Snap the window to the bottom half."], ["M", "Maximise", "Fill the display without going full screen."], ["C", "Centre", "Centre the window at a comfortable size."], ["1", "Left third", "Snap to the left third of a wide display."], ["2", "Middle third", "Snap to the middle third."], ["3", "Right third", "Snap to the right third."], ["N", "Next display", "Move the window to your next display and fill it."]],
    S: [["M", "Mute", "Mute or unmute all sound."], ["I", "Microphone", "Cut or restore the microphone."], ["U", "Volume up", "Raise the volume by ten."], ["J", "Volume down", "Lower the volume by ten."], ["O", "Next output", "Switch to the next speakers or headphones (Mac and Linux)."]],
    D: [["K", "Dark mode", "Switch between light and dark."], ["B", "Brighter", "Raise the screen brightness."], ["V", "Dimmer", "Lower the screen brightness."], ["S", "Sleep displays", "Turn the screens off and leave the computer running."], ["H", "Hide Dock or taskbar", "Hide it until the pointer reaches the edge."]],
    F: [["A", "Screenshot area", "Drag over part of the screen and copy it."], ["S", "Screenshot screen", "Copy the whole screen to the clipboard."], ["H", "Hidden files", "Show or hide hidden files."], ["D", "Desktop icons", "Show or hide everything on the desktop."], ["E", "Eject all", "Safely remove every external drive (Mac and Linux)."], ["T", "Empty trash", "Empty the Trash or Recycle Bin."], ["C", "Clear shelf", "Take every file off the shelf."]],
    M: [["P", "Play or pause", "Play or pause whatever is playing."], ["N", "Next track", "Skip to the next track."], ["B", "Previous track", "Go back a track."]],
    N: [["W", "Wi‑Fi", "Turn Wi‑Fi on or off."], ["B", "Bluetooth", "Turn Bluetooth on or off."]],
    P: [["A", "Awake 1 hour", "Keep the computer and screen awake for an hour."], ["I", "Awake always", "Stay awake until you turn it off."], ["X", "Allow sleep", "Let the computer sleep again."], ["S", "Sleep now", "Put the computer to sleep."], ["L", "Lock", "Lock the screen."]],
    Q: [["T", "Timer 25", "Start a 25-minute focus timer."], ["F", "Timer 50", "Start a 50-minute focus timer."], ["X", "Stop timer", "Stop the focus timer."], ["E", "Eye breaks", "Turn 20-20-20 eye-break reminders on or off."], ["1", "Deep work", "Awake for two hours, mute, a 50-minute timer, eye breaks."], ["2", "Present", "Awake, clean desktop, hidden Dock, mute."], ["4", "Daylight", "Light mode, bright screen, sound on."], ["5", "Wind down", "Dark mode, volume 30, timers off."], ["3", "Night", "Dark mode, volume 25, screen dimmed."], ["0", "Reset", "Undo scene changes and stop timers."]]
  },
  day: [
    { m: 430, name: "Daylight", text: "Light mode, a bright screen and sound back on. One press of Q then 4.", v: [85, 50, 0, 0] },
    { m: 570, name: "Deep work", text: "Awake for two hours, sound muted, a 50-minute timer counting down in the island, and eye-break reminders on.", v: [85, 0, 0, 1] },
    { m: 780, name: "Present", text: "The computer stays awake, desktop icons disappear, the Dock hides and sound mutes before you share your screen.", v: [85, 0, 0, 1] },
    { m: 1120, name: "Wind down", text: "Dark mode comes on, volume settles at 30 and the timers stop.", v: [70, 30, 1, 0] },
    { m: 1370, name: "Night", text: "Dark mode, volume at 25 and the screen dimmed to 35%.", v: [35, 25, 1, 0] }
  ],
  layers: [
    ["Surface", "The control centre and the island. They draw the controls and listen for your keys. They hold no settings of their own."],
    ["Router", "Turns a chord, a click or a search into exactly one command, then tells you what it did."],
    ["Adapters", "One adapter for each operating system. Each knows how to read and change the settings its system already has."],
    ["Your system", "HELIOS changes the settings your computer already owns. Quit the app and they stay where you put them."]
  ],
  principles: [
    ["No account", "HELIOS never asks who you are. There is nothing to sign in to."],
    ["Nothing leaves", "Controls act on this computer. No usage is uploaded, measured or sold. It only goes online for album art and for what you ask its apps to fetch, like the weather or a news feed."],
    ["One readable file", "Your look, tiles, shortcuts and shelf live in a single helios.json file in your user folder."],
    ["Every change is confirmed", "Each command shows a short note saying what it changed, so nothing happens silently."],
    ["The system stays in charge", "HELIOS sets the same switches your settings app does. It replaces none of them."],
    ["Light when idle", "With the panel closed, HELIOS only checks the battery, the clock and what is playing every few seconds."]
  ],
  road: [
    ["Now", "Version 2.4", "Face Unlock with a live match score, 31 built-in apps, and installers for Mac, Windows and Linux. Plus glass you can tune, nine themes, your own scenes, daily schedules and global shortcuts."],
    ["Next", "More on Windows", "Switching audio outputs and connecting Bluetooth devices from HELIOS."],
    ["Next", "Snapping on Wayland", "Window snapping for Linux desktops that use Wayland instead of X11."],
    ["Later", "Signed installers", "Signed and notarised downloads, so your computer opens HELIOS without a warning."],
    ["Later", "Plug-ins", "A documented way to add your own tiles and controls."]
  ],

  faq: [
    ["Which computers does HELIOS run on?", "Mac (Apple Silicon and Intel, macOS 12 or later), Windows 10 and 11, and Linux. On Linux, each control turns on when its standard tool is installed, and HELIOS lists the packages in Customise."],
    ["Is there a phone or tablet version?", "No. iPhone, iPad and Android do not let apps change system settings like volume, Wi‑Fi, dark mode or window layout, so HELIOS could not do its job there."],
    ["Can I use HELIOS in a browser?", "No. HELIOS has to run on your computer to change real settings, so there is no web version."],
    ["Can I change how it looks?", "Yes. Appearance has nine themes, any accent colour, light and dark modes, and sliders for the glass itself: frost, blur, tint and corner radius. You can also resize the interface, restyle the island, and choose which tiles appear on Home."],
    ["Can I make my own scenes and shortcuts?", "Yes. Automations lets you build a scene from any controls, run scenes at a set time every day, and give any control a shortcut that works in every app."],
    ["Does it replace my settings app?", "No. HELIOS sets the same switches from one place. Anything you change in HELIOS shows in your system settings, and the reverse is true as well."],
    ["How do I open it?", "Press ⌥ Space on a Mac or Ctrl Alt Space on Windows and Linux, click the icon in the menu bar or system tray, or click the island at the top of the screen. You can change the shortcut in Customise."],
    ["How does Face Unlock work?", "Record your face once in the Face Unlock section. When your computer locks or wakes, HELIOS looks for you through the camera, checks it is a live face, and unlocks. It shows a match score each time. Everything runs on your computer and nothing is uploaded. On Windows it sets up Windows Hello instead, because Windows only lets Windows Hello open the lock screen."],
    ["How do I quit HELIOS?", "Click Quit HELIOS at the bottom of the sidebar or the power button at the top, press ⌘Q on a Mac or Ctrl+Q on Windows and Linux while it is open, or choose Quit from its menu bar or tray icon."],
    ["Do I have to learn the chords?", "No. Type what you want in the search bar. Each result shows its chord, so you pick them up as you go."],
    ["Why does my computer warn me the first time?", "The downloads are not signed with a paid developer certificate yet. On a Mac, open System Settings › Privacy & Security and click Open Anyway. On Windows, click More info › Run anyway."],
    ["What happens if I quit HELIOS?", "Your settings stay as they are. Timers and eye-break reminders stop until you open it again."],
    ["What is the glass made of?", "The look is modelled on silica aerogel, a solid that is almost entirely air. Chapter 06 explains it and lets you change its density."]
  ]
};
