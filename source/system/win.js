/* HELIOS on Windows: Core Audio (volume, mute, mic), WinRT radios (Wi‑Fi, Bluetooth), system media sessions,
   Win32 window placement, WMI brightness and battery, and registry settings. Everything runs through Windows PowerShell,
   which ships with Windows 10 and 11; the small native helper is compiled once into %LOCALAPPDATA%\HELIOS. */
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const C = require("./common");
const { run, safe } = C;
const DIR = path.join(process.env.LOCALAPPDATA || os.tmpdir(), "HELIOS");
const PS = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");

const NATIVE = String.raw`using System;
using System.Runtime.InteropServices;
namespace Helios {
  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int _a(); int _b(); int _c(); int _d();
    int SetMasterVolumeLevelScalar(float level, Guid ctx);
    int _e();
    int GetMasterVolumeLevelScalar(out float level);
    int _f(); int _g(); int _h(); int _i();
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, Guid ctx);
    int GetMute(out bool mute);
  }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice { int Activate(ref Guid id, int ctx, IntPtr p, out IAudioEndpointVolume v); }
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator { int _a(); int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice d); }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCom { }
  public static class Audio {
    static IAudioEndpointVolume V(int flow) {
      var e = new MMDeviceEnumeratorCom() as IMMDeviceEnumerator; IMMDevice d;
      Marshal.ThrowExceptionForHR(e.GetDefaultAudioEndpoint(flow, flow == 1 ? 2 : 1, out d));
      IAudioEndpointVolume v; var id = typeof(IAudioEndpointVolume).GUID;
      Marshal.ThrowExceptionForHR(d.Activate(ref id, 23, IntPtr.Zero, out v)); return v;
    }
    public static float Volume { get { float v; Marshal.ThrowExceptionForHR(V(0).GetMasterVolumeLevelScalar(out v)); return v; } set { Marshal.ThrowExceptionForHR(V(0).SetMasterVolumeLevelScalar(value, Guid.Empty)); } }
    public static bool Mute { get { bool m; Marshal.ThrowExceptionForHR(V(0).GetMute(out m)); return m; } set { Marshal.ThrowExceptionForHR(V(0).SetMute(value, Guid.Empty)); } }
    public static bool MicMute { get { bool m; Marshal.ThrowExceptionForHR(V(1).GetMute(out m)); return m; } set { Marshal.ThrowExceptionForHR(V(1).SetMute(value, Guid.Empty)); } }
  }
  public static class Win {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int size);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte sc, uint f, UIntPtr ex);
    static void Dpi() { try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { } }
    static RECT Vis(IntPtr h) { RECT r; if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(h, out r); return r; }
    public static long Fore() { return GetForegroundWindow().ToInt64(); }
    public static void Focus(long h) { Key(0x12); SetForegroundWindow(new IntPtr(h)); }
    public static string Frame(long hl) { Dpi(); var r = Vis(new IntPtr(hl)); return r.L + "|" + r.T + "|" + (r.R - r.L) + "|" + (r.B - r.T); }
    public static void Place(long hl, int x, int y, int w, int hh) {
      Dpi(); var h = new IntPtr(hl); if (IsZoomed(h)) ShowWindow(h, 9);
      RECT wr; GetWindowRect(h, out wr); var v = Vis(h);
      int dl = v.L - wr.L, dt = v.T - wr.T, dr = wr.R - v.R, db = wr.B - v.B;
      SetWindowPos(h, IntPtr.Zero, x - dl, y - dt, w + dl + dr, hh + dt + db, 0x0014);
    }
    public static void MonitorOff() { PostMessage(new IntPtr(0xFFFF), 0x0112, new IntPtr(0xF170), new IntPtr(2)); }
    public static void Key(byte vk) { keybd_event(vk, 0, 0, UIntPtr.Zero); keybd_event(vk, 0, 2, UIntPtr.Zero); }
  }
}`;

const PRELUDE = String.raw`$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$hdir = Join-Path $env:LOCALAPPDATA 'HELIOS'
$hdll = Join-Path $hdir 'helios-native-2.dll'
if (-not (Test-Path $hdll)) { Add-Type -TypeDefinition (Get-Content -Raw (Join-Path $hdir 'native.cs')) -OutputAssembly $hdll -Language CSharp }
Add-Type -Path $hdll
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$script:asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`" + String.raw`1' })[0]
function Await($op, [Type]$t) { $task = $script:asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }
function Radios {
  [Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
  [Windows.Devices.Radios.RadioAccessStatus,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
  Await ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null
  Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
}
function SetRadio($kind, $on) {
  $r = Radios | Where-Object { $_.Kind -eq $kind } | Select-Object -First 1
  if (-not $r) { throw "This PC has no $kind radio." }
  [Windows.Devices.Radios.RadioState,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
  Await ($r.SetStateAsync($(if ($on) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }))) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null
}
function RestartExplorer { Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue }
`;

let ready = false;
const ensure = () => { if (ready) return; fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, "native.cs"), NATIVE); fs.writeFileSync(path.join(DIR, "prelude.ps1"), PRELUDE); ready = true; };
let chain = Promise.resolve();
const ps = (script, timeout = 15000) => {
  const job = chain.then(() => {
    ensure();
    const full = `. '${path.join(DIR, "prelude.ps1").replace(/'/g, "''")}'\n${script}`;
    return run(PS, ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(full, "utf16le").toString("base64")], timeout);
  });
  chain = job.catch(() => {});
  return job;
};
const n = v => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const ADV = "'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'";
const THEME = "'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'";
const STUCK = "'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StuckRects3'";

const SNAPSHOT = String.raw`$o = @{}
try { $o.volume = [int][Math]::Round([Helios.Audio]::Volume * 100); $o.muted = [Helios.Audio]::Mute } catch {}
try { $o.mic = [Helios.Audio]::MicMute } catch {}
try { $p = Get-ItemProperty ${THEME}; $o.dark = ($p.AppsUseLightTheme -eq 0) } catch {}
try { $o.brightness = [int](Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness | Select-Object -First 1).CurrentBrightness } catch { $o.brightness = $null }
try { $b = Get-CimInstance Win32_Battery | Select-Object -First 1; if ($b) { $ch = @(2,6,7,8,9) -contains [int]$b.BatteryStatus; $o.battery = @{ present = $true; pct = [int]$b.EstimatedChargeRemaining; state = $(if ($ch) { 'charging' } else { 'discharging' }); source = $(if ($ch) { 'AC' } else { 'Battery' }) } } else { $o.battery = @{ present = $false; source = 'AC' } } } catch {}
try { $rs = Radios; $w = $rs | Where-Object { $_.Kind -eq 'WiFi' } | Select-Object -First 1; $bt = $rs | Where-Object { $_.Kind -eq 'Bluetooth' } | Select-Object -First 1; if ($w) { $o.wifiOn = ($w.State -eq 'On') }; if ($bt) { $o.btOn = ($bt.State -eq 'On') } } catch {}
try { $s = (netsh wlan show interfaces) | Select-String '^\s+SSID\s+:\s+(.+)$' | Select-Object -First 1; if ($s) { $o.ssid = $s.Matches[0].Groups[1].Value.Trim() } } catch {}
try { $a = Get-ItemProperty ${ADV}; $o.hidden = ($a.Hidden -eq 1); $o.desktop = -not ($a.HideIcons -eq 1) } catch {}
try { $v = (Get-ItemProperty ${STUCK}).Settings; $o.taskbarHide = ($v[8] -eq 3) } catch {}
$o | ConvertTo-Json -Compress -Depth 4`;

let lastSnap = null;
const snapshot = async () => {
  const o = JSON.parse(await ps(SNAPSHOT, 20000) || "{}"); lastSnap = o;
  return {
    sound: o.volume != null ? { volume: o.volume, muted: !!o.muted, input: null } : null, micMuted: !!o.mic,
    brightness: o.brightness == null ? null : o.brightness, dark: o.dark ?? null, dockHide: o.taskbarHide ?? null,
    hiddenFiles: o.hidden ?? null, desktopIcons: o.desktop ?? null,
    wifi: o.wifiOn == null ? null : { on: !!o.wifiOn, ssid: o.ssid || null, device: "wifi" },
    bt: { available: o.btOn != null, on: o.btOn ?? null, devices: [] }, battery: o.battery || null,
    outputs: { available: false, list: [], current: null }
  };
};

const sound = {
  setVolume: v => ps(`[Helios.Audio]::Volume = [float](${n(v)} / 100)`),
  setMuted: m => ps(`[Helios.Audio]::Mute = $${!!m}`),
  setMic: off => ps(`[Helios.Audio]::MicMute = $${!!off}`),
  outputs: async () => ({ available: false, list: [], current: null }), setOutput: async () => { throw new Error("Switch outputs from the Windows sound menu."); }
};
const display = {
  setBrightness: v => ps(`Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]0; Brightness = [byte]${n(v)} } | Out-Null`),
  step: async () => { throw new Error("This display does not report brightness to Windows."); },
  setDark: on => ps(`Set-ItemProperty ${THEME} AppsUseLightTheme ${on ? 0 : 1}; Set-ItemProperty ${THEME} SystemUsesLightTheme ${on ? 0 : 1}`),
  sleep: () => ps("[Helios.Win]::MonitorOff()")
};
const network = {
  setWifi: on => ps(`SetRadio 'WiFi' $${!!on}`),
  setBluetooth: on => ps(`SetRadio 'Bluetooth' $${!!on}`),
  btConnect: async () => { throw new Error("Connect devices from Windows Bluetooth settings."); }
};
const power = {
  sleep: () => run("rundll32.exe", ["powrprof.dll,SetSuspendState", "0,1,0"]),
  lock: () => run("rundll32.exe", ["user32.dll,LockWorkStation"]),
  restart: () => run("shutdown.exe", ["/r", "/t", "0"]), shutdown: () => run("shutdown.exe", ["/s", "/t", "0"]), logout: () => run("shutdown.exe", ["/l"])
};
const procs = async () => { const total = os.totalmem(); const a = JSON.parse(await ps("@(Get-Process | Where-Object { $_.MainWindowTitle } | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Id,ProcessName,WorkingSet64) | ConvertTo-Json -Compress") || "[]"); return (Array.isArray(a) ? a : [a]).map(p => ({ pid: p.Id, name: p.ProcessName, cpu: null, mem: Math.round(1000 * p.WorkingSet64 / total) / 10 })); };
const finder = {
  setHidden: on => ps(`Set-ItemProperty ${ADV} Hidden ${on ? 1 : 2}; (New-Object -ComObject Shell.Application).Windows() | ForEach-Object { try { $_.Refresh() } catch {} }`),
  setDesktopIcons: on => ps(`Set-ItemProperty ${ADV} HideIcons ${on ? 0 : 1}; RestartExplorer`),
  setDockHide: on => ps(`$v = (Get-ItemProperty ${STUCK}).Settings; $v[8] = ${on ? 3 : 2}; Set-ItemProperty ${STUCK} Settings $v; RestartExplorer`),
  emptyTrash: () => ps("Clear-RecycleBin -Force -ErrorAction SilentlyContinue"),
  ejectAll: async () => { throw new Error("Use Safely Remove Hardware in the taskbar."); },
  shotArea: () => run("explorer.exe", ["ms-screenclip:"]).catch(() => {}),
  shotScreen: () => ps("[Helios.Win]::Key(0x2C)")
};
const windows = {
  frontApp: () => ps("[Helios.Win]::Fore()"),
  activate: h => ps(`[Helios.Win]::Focus([long]${Number(h) || 0})`),
  async frame(h) { const [x, y, w, hh] = (await ps(`[Helios.Win]::Frame([long]${Number(h) || 0})`)).split("|").map(Number); return { x, y, width: w, height: hh, physical: true }; },
  place: (h, r) => ps(`[Helios.Win]::Place([long]${Number(h) || 0}, ${Math.round(r.x)}, ${Math.round(r.y)}, ${Math.round(r.width)}, ${Math.round(r.height)})`)
};
const media = {
  async now() {
    const out = await ps(String.raw`[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$m = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$s = $m.GetCurrentSession()
if ($s) { $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]); @{ app = ($s.SourceAppUserModelId -replace '\.exe$', '' -replace '^.*[!\\]', ''); state = $s.GetPlaybackInfo().PlaybackStatus.ToString().ToLower(); title = $p.Title; artist = $p.Artist } | ConvertTo-Json -Compress } else { 'null' }`);
    const o = JSON.parse(out || "null"); return o && (o.title || o.state === "playing") ? { app: o.app || "Media", state: o.state, title: o.title, artist: o.artist, art: null } : null;
  },
  cmd: (_a, c) => ps(`[Helios.Win]::Key(${{ playpause: "0xB3", next: "0xB0", prev: "0xB1" }[c]})`)
};
const netRate = C.rate();
const stats = {
  cpu: C.cpu, disk: C.disk,
  mem: async () => Math.round(100 * (1 - os.freemem() / os.totalmem())),
  async net() { const out = await run("netstat", ["-e"]); const m = out.match(/Bytes\s+(\d+)\s+(\d+)/); return m ? netRate(Number(m[1]), Number(m[2])) : { down: 0, up: 0 }; }
};
const caps = () => {
  const s = lastSnap || {};
  return {
    os: "win", volume: true, mic: true, outputs: false, brightnessExact: s.brightness != null, brightnessStep: false,
    dark: true, dock: true, dockName: "taskbar", hidden: true, desktop: true, wifi: s.wifiOn != null, bt: s.btOn != null, battery: true, sleep: true, lock: true,
    displaySleep: true, trash: true, eject: false, shotArea: true, shotScreen: true, snap: true, media: true, login: true, slowMedia: true, extras: []
  };
};

module.exports = { procs, MAC: false, run, safe, findBin: () => null, caps, snapshot, sound, display, network, power, finder, windows, media, stats };
