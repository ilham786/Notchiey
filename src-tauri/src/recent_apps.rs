use crate::config::{get_config_dir, wide};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

#[cfg(windows)]
use windows::{
    core::{PCWSTR, PWSTR},
    Win32::{
        Foundation::{BOOL, CloseHandle, HWND, LPARAM, MAX_PATH, WPARAM},
        Graphics::Gdi::{
            CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP,
            BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP, HGDIOBJ,
        },
        System::{
            Com::{CoInitializeEx, COINIT_APARTMENTTHREADED},
            Threading::{
                AttachThreadInput, GetCurrentThreadId, OpenProcess, QueryFullProcessImageNameW,
                PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
            },
        },
        UI::{
            Shell::{ShellExecuteW, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON},
            WindowsAndMessaging::{
                AllowSetForegroundWindow, BringWindowToTop, DestroyIcon, EnumChildWindows,
                EnumWindows, GetClassLongPtrW, GetClassNameW, GetForegroundWindow, GetIconInfo,
                GetWindow, GetWindowLongW, GetWindowTextW, GetWindowThreadProcessId, IsIconic,
                IsWindowVisible, SendMessageTimeoutW, SetForegroundWindow, ShowWindow, ASFW_ANY,
                GCLP_HICON, GCLP_HICONSM, GW_OWNER, GWL_EXSTYLE, HICON, ICONINFO, ICON_BIG,
                ICON_SMALL2, SMTO_ABORTIFHUNG, SW_RESTORE, SW_SHOWNORMAL, WM_GETICON,
                WS_EX_APPWINDOW, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
            },
        },
    },
};

#[cfg(windows)]
#[link(name = "dwmapi")]
extern "system" {
    fn DwmGetWindowAttribute(
        hwnd: isize,
        dw_attribute: u32,
        pv_attribute: *mut std::ffi::c_void,
        cb_attribute: u32,
    ) -> i32;
}

#[cfg(windows)]
#[link(name = "shell32")]
extern "system" {
    fn SHGetFileInfoW(
        psz_path: *const u16,
        dw_file_attributes: u32,
        psfi: *mut SHFILEINFOW,
        cb_file_info: u32,
        u_flags: u32,
    ) -> usize;
}

const MAX_STORED_RECENT: usize = 12;
const MAX_RETURN_RECENT: usize = 4;

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct RecentAppItem {
    pub id: String,
    pub name: String,
    pub exe_path: String,
    pub running: bool,
    pub last_used_ms: u64,
    #[serde(default)]
    pub icon_data: String,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
struct PersistedRecentEntry {
    id: String,
    name: String,
    exe_path: String,
    last_used_ms: u64,
}

#[derive(Default)]
struct RecentAppsState {
    entries: Vec<PersistedRecentEntry>,
    icons: HashMap<String, String>,
    loaded: bool,
    last_fg_id: String,
    last_fg_hwnd: isize,
    last_poll_ms: u64,
    last_emit_sig: String,
}

fn state_lock() -> &'static Mutex<RecentAppsState> {
    static LOCK: OnceLock<Mutex<RecentAppsState>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(RecentAppsState::default()))
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn recent_store_path() -> PathBuf {
    get_config_dir().join("recent_apps.json")
}

fn load_persisted(st: &mut RecentAppsState) {
    if st.loaded {
        return;
    }
    st.loaded = true;
    let p = recent_store_path();
    if let Ok(raw) = fs::read_to_string(&p) {
        if let Ok(list) = serde_json::from_str::<Vec<PersistedRecentEntry>>(&raw) {
            st.entries = list
                .into_iter()
                .filter(|e| !e.exe_path.is_empty() && Path::new(&e.exe_path).exists())
                .take(MAX_STORED_RECENT)
                .collect();
        }
    }
}

fn save_persisted(entries: &[PersistedRecentEntry]) {
    let p = recent_store_path();
    if let Some(parent) = p.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(entries) {
        let _ = fs::write(p, json);
    }
}

fn friendly_app_name(exe_path: &str, win_title: &str) -> String {
    let stem = Path::new(exe_path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("App")
        .trim();
    let lower = stem.to_ascii_lowercase();

    let known = match lower.as_str() {
        "chrome" => Some("Chrome"),
        "msedge" => Some("Edge"),
        "firefox" => Some("Firefox"),
        "brave" => Some("Brave"),
        "opera" | "opera_gx" => Some("Opera"),
        "code" | "code - insiders" => Some("VS Code"),
        "antigravity" => Some("Antigravity"),
        "cursor" => Some("Cursor"),
        "windsurf" => Some("Windsurf"),
        "idea64" => Some("IntelliJ"),
        "pycharm64" => Some("PyCharm"),
        "explorer" => Some("Explorer"),
        "windowsterminal" | "wt" => Some("Terminal"),
        "powershell" | "pwsh" => Some("PowerShell"),
        "cmd" => Some("CMD"),
        "spotify" => Some("Spotify"),
        "discord" => Some("Discord"),
        "whatsapp" | "whatsapp.root" => Some("WhatsApp"),
        "telegram" => Some("Telegram"),
        "slack" => Some("Slack"),
        "teams" | "ms-teams" => Some("Teams"),
        "notion" => Some("Notion"),
        "obsidian" => Some("Obsidian"),
        "figma" => Some("Figma"),
        "steam" => Some("Steam"),
        "vlc" => Some("VLC"),
        "obs64" => Some("OBS"),
        "winword" => Some("Word"),
        "excel" => Some("Excel"),
        "powerpnt" => Some("PowerPoint"),
        "onenote" => Some("OneNote"),
        "outlook" | "olk" => Some("Outlook"),
        "notepad" => Some("Notepad"),
        "notepad++" => Some("Notepad++"),
        "mspaint" => Some("Paint"),
        "snippingtool" | "screensketch" => Some("Snipping"),
        "calculatorapp" | "calc" => Some("Calculator"),
        "systemsettings" => Some("Settings"),
        "taskmgr" => Some("Task Mgr"),
        "7zfm" => Some("7-Zip"),
        "winrar" => Some("WinRAR"),
        "photoshop" => Some("Photoshop"),
        "blender" => Some("Blender"),
        "postman" => Some("Postman"),
        "docker desktop" => Some("Docker"),
        _ => None,
    };
    if let Some(name) = known {
        return name.to_string();
    }

    if lower.contains("whatsapp") {
        return "WhatsApp".to_string();
    }
    if lower.contains("windowsterminal") {
        return "Terminal".to_string();
    }

    // If the EXE is generic (e.g. javaw / python / ApplicationFrameHost), try tail of title
    if matches!(lower.as_str(), "javaw" | "java" | "electron" | "python" | "pythonw") && !win_title.is_empty() {
        let candidate = win_title
            .rsplit(" - ")
            .next()
            .unwrap_or(win_title)
            .trim();
        if !candidate.is_empty() && candidate.chars().count() <= 18 {
            return candidate.to_string();
        }
    }

    // Clean stem: replace underscores/hyphens and title-case words
    let cleaned = stem.replace(['_', '-'], " ");
    let mut out = String::new();
    for (i, part) in cleaned.split_whitespace().enumerate() {
        if i > 0 {
            out.push(' ');
        }
        let mut chars = part.chars();
        if let Some(first) = chars.next() {
            out.extend(first.to_uppercase());
            out.push_str(chars.as_str());
        }
    }
    if out.is_empty() {
        "App".to_string()
    } else {
        out
    }
}

#[cfg(windows)]
fn is_noise_process(exe_path: &str) -> bool {
    let fname = Path::new(exe_path)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    matches!(
        fname.as_str(),
        "" | "notchiey.exe"
            | "mangnotch.exe"
            | "applicationframehost.exe"
            | "shellexperiencehost.exe"
            | "startmenuexperiencehost.exe"
            | "searchhost.exe"
            | "searchapp.exe"
            | "textinputhost.exe"
            | "lockapp.exe"
            | "systemsettingsbroker.exe"
            | "backgroundtaskhost.exe"
            | "runtimebroker.exe"
            | "dllhost.exe"
            | "conhost.exe"
            | "svchost.exe"
            | "dwm.exe"
            | "csrss.exe"
            | "sihost.exe"
            | "ctfmon.exe"
            | "smartscreen.exe"
            | "consent.exe"
            | "widgets.exe"
            | "widgetservice.exe"
            | "gamebar.exe"
            | "gamebarpresencewriter.exe"
            | "pickerhost.exe"
            | "crossdeviceservice.exe"
            | "phoneexperiencehost.exe"
    )
}

#[cfg(windows)]
unsafe fn query_process_exe(pid: u32) -> Option<String> {
    if pid == 0 || pid == std::process::id() {
        return None;
    }
    let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
        return None;
    };
    let mut buf = vec![0u16; MAX_PATH as usize * 4];
    let mut size = buf.len() as u32;
    let ok = QueryFullProcessImageNameW(
        handle,
        PROCESS_NAME_WIN32,
        PWSTR(buf.as_mut_ptr()),
        &mut size,
    )
    .is_ok();
    let _ = CloseHandle(handle);
    if !ok || size == 0 {
        return None;
    }
    Some(String::from_utf16_lossy(&buf[..size as usize]))
}

#[cfg(windows)]
unsafe fn get_hwnd_class(hwnd: HWND) -> String {
    let mut buf = [0u16; 96];
    let n = GetClassNameW(hwnd, &mut buf);
    if n > 0 {
        String::from_utf16_lossy(&buf[..n as usize])
    } else {
        String::new()
    }
}

#[cfg(windows)]
unsafe fn get_hwnd_title(hwnd: HWND) -> String {
    let mut buf = [0u16; 160];
    let n = GetWindowTextW(hwnd, &mut buf);
    if n > 0 {
        String::from_utf16_lossy(&buf[..n as usize])
    } else {
        String::new()
    }
}

#[cfg(windows)]
struct ChildFindCtx {
    host_pid: u32,
    found_exe: Option<String>,
}

#[cfg(windows)]
unsafe extern "system" fn enum_uwp_child_cb(child: HWND, lparam: LPARAM) -> BOOL {
    let ctx = &mut *(lparam.0 as *mut ChildFindCtx);
    let mut pid: u32 = 0;
    GetWindowThreadProcessId(child, Some(&mut pid));
    if pid != 0 && pid != ctx.host_pid {
        if let Some(exe) = query_process_exe(pid) {
            if !is_noise_process(&exe) {
                ctx.found_exe = Some(exe);
                return BOOL(0);
            }
        }
    }
    BOOL(1)
}

#[cfg(windows)]
unsafe fn resolve_window_exe(hwnd: HWND) -> Option<String> {
    let mut pid: u32 = 0;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    let exe = query_process_exe(pid)?;
    let fname = Path::new(&exe)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if fname == "applicationframehost.exe" {
        let mut ctx = ChildFindCtx {
            host_pid: pid,
            found_exe: None,
        };
        let _ = EnumChildWindows(
            hwnd,
            Some(enum_uwp_child_cb),
            LPARAM(&mut ctx as *mut _ as isize),
        );
        return ctx.found_exe;
    }
    if is_noise_process(&exe) {
        return None;
    }
    Some(exe)
}

#[cfg(windows)]
fn rgba_to_png(w: usize, h: usize, rgba: &[u8]) -> Option<Vec<u8>> {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return None;
    }
    let mut raw = Vec::with_capacity(h * (1 + w * 4));
    for y in 0..h {
        raw.push(0u8);
        let row = &rgba[y * w * 4..(y + 1) * w * 4];
        raw.extend_from_slice(row);
    }

    let mut zlib = Vec::with_capacity(raw.len() + 64);
    zlib.extend_from_slice(&[0x78, 0x01]);
    let mut pos = 0;
    while pos < raw.len() {
        let chunk_len = (raw.len() - pos).min(65535);
        let is_last = pos + chunk_len >= raw.len();
        zlib.push(if is_last { 0x01 } else { 0x00 });
        let len16 = chunk_len as u16;
        zlib.extend_from_slice(&len16.to_le_bytes());
        zlib.extend_from_slice(&(!len16).to_le_bytes());
        zlib.extend_from_slice(&raw[pos..pos + chunk_len]);
        pos += chunk_len;
    }
    let (mut s1, mut s2) = (1u32, 0u32);
    for &byte in &raw {
        s1 = (s1 + byte as u32) % 65521;
        s2 = (s2 + s1) % 65521;
    }
    zlib.extend_from_slice(&((s2 << 16) | s1).to_be_bytes());

    fn crc32(data: &[u8]) -> u32 {
        let mut crc = 0xFFFF_FFFFu32;
        for &b in data {
            crc ^= b as u32;
            for _ in 0..8 {
                crc = if (crc & 1) != 0 {
                    (crc >> 1) ^ 0xEDB8_8320
                } else {
                    crc >> 1
                };
            }
        }
        !crc
    }

    fn push_chunk(out: &mut Vec<u8>, tag: &[u8; 4], payload: &[u8]) {
        out.extend_from_slice(&(payload.len() as u32).to_be_bytes());
        let start = out.len();
        out.extend_from_slice(tag);
        out.extend_from_slice(payload);
        let c = crc32(&out[start..]);
        out.extend_from_slice(&c.to_be_bytes());
    }

    let mut png = Vec::with_capacity(zlib.len() + 64);
    png.extend_from_slice(&[137, 80, 78, 71, 13, 10, 26, 10]);
    let mut ihdr = Vec::with_capacity(13);
    ihdr.extend_from_slice(&(w as u32).to_be_bytes());
    ihdr.extend_from_slice(&(h as u32).to_be_bytes());
    ihdr.extend_from_slice(&[8, 6, 0, 0, 0]); // 8-bit RGBA
    push_chunk(&mut png, b"IHDR", &ihdr);
    push_chunk(&mut png, b"IDAT", &zlib);
    push_chunk(&mut png, b"IEND", &[]);
    Some(png)
}

#[cfg(windows)]
unsafe fn hicon_to_png_data_url(hicon: HICON) -> Option<String> {
    if hicon.is_invalid() || hicon.0.is_null() {
        return None;
    }
    let mut info = ICONINFO::default();
    if GetIconInfo(hicon, &mut info).is_err() {
        return None;
    }

    let result = (|| -> Option<String> {
        let hdc = CreateCompatibleDC(None);
        if hdc.is_invalid() {
            return None;
        }

        let target_bmp: HBITMAP = if !info.hbmColor.is_invalid() {
            info.hbmColor
        } else {
            info.hbmMask
        };
        if target_bmp.is_invalid() {
            let _ = DeleteDC(hdc);
            return None;
        }

        let mut bmp = BITMAP::default();
        let got_obj = GetObjectW(
            HGDIOBJ(target_bmp.0),
            std::mem::size_of::<BITMAP>() as i32,
            Some(&mut bmp as *mut _ as *mut std::ffi::c_void),
        );
        if got_obj == 0 || bmp.bmWidth <= 0 || bmp.bmHeight == 0 {
            let _ = DeleteDC(hdc);
            return None;
        }

        let w = bmp.bmWidth as usize;
        let h = if info.hbmColor.is_invalid() {
            (bmp.bmHeight.unsigned_abs() as usize) / 2
        } else {
            bmp.bmHeight.unsigned_abs() as usize
        };
        if w == 0 || h == 0 || w > 256 || h > 256 {
            let _ = DeleteDC(hdc);
            return None;
        }

        let mut bi = BITMAPINFO::default();
        bi.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w as i32,
            biHeight: -(h as i32), // top-down
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        };

        let mut bgra = vec![0u8; w * h * 4];
        if !info.hbmColor.is_invalid() {
            let lines = GetDIBits(
                hdc,
                info.hbmColor,
                0,
                h as u32,
                Some(bgra.as_mut_ptr() as *mut _),
                &mut bi,
                DIB_RGB_COLORS,
            );
            if lines == 0 {
                let _ = DeleteDC(hdc);
                return None;
            }
        }

        let has_alpha = bgra.chunks_exact(4).any(|px| px[3] != 0);
        let mut mask_bgra = Vec::new();
        if (!has_alpha || info.hbmColor.is_invalid()) && !info.hbmMask.is_invalid() {
            let mut mbi = BITMAPINFO::default();
            mbi.bmiHeader = BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w as i32,
                biHeight: -(h as i32),
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            };
            mask_bgra.resize(w * h * 4, 0);
            let _ = GetDIBits(
                hdc,
                info.hbmMask,
                0,
                h as u32,
                Some(mask_bgra.as_mut_ptr() as *mut _),
                &mut mbi,
                DIB_RGB_COLORS,
            );
        }

        let _ = DeleteDC(hdc);

        let mut rgba = Vec::with_capacity(w * h * 4);
        for (i, px) in bgra.chunks_exact(4).enumerate() {
            let b = px[0];
            let g = px[1];
            let r = px[2];
            let a = if has_alpha {
                px[3]
            } else if !mask_bgra.is_empty() {
                let m = mask_bgra[i * 4];
                if m == 0 { 255 } else { 0 }
            } else {
                255
            };
            rgba.extend_from_slice(&[r, g, b, a]);
        }

        let png = rgba_to_png(w, h, &rgba)?;
        Some(format!("data:image/png;base64,{}", BASE64.encode(&png)))
    })();

    if !info.hbmColor.is_invalid() {
        let _ = DeleteObject(HGDIOBJ(info.hbmColor.0));
    }
    if !info.hbmMask.is_invalid() {
        let _ = DeleteObject(HGDIOBJ(info.hbmMask.0));
    }
    result
}

#[cfg(windows)]
unsafe fn get_window_hicon(hwnd: HWND) -> Option<HICON> {
    if hwnd.0.is_null() {
        return None;
    }
    for kind in [ICON_BIG, ICON_SMALL2] {
        let mut res: usize = 0;
        let ok = SendMessageTimeoutW(
            hwnd,
            WM_GETICON,
            WPARAM(kind as usize),
            LPARAM(0),
            SMTO_ABORTIFHUNG,
            45,
            Some(&mut res),
        );
        if ok.0 != 0 && res != 0 {
            return Some(HICON(res as *mut _));
        }
    }
    for idx in [GCLP_HICON, GCLP_HICONSM] {
        let ptr = GetClassLongPtrW(hwnd, idx);
        if ptr != 0 {
            return Some(HICON(ptr as *mut _));
        }
    }
    None
}

#[cfg(windows)]
fn extract_icon_for_app(exe_path: &str, hwnd: isize) -> String {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let is_uwp = exe_path.to_ascii_lowercase().contains("\\windowsapps\\")
            || exe_path.to_ascii_lowercase().contains("\\systemapps\\");

        // For UWP/Store apps, a live window HICON looks cleaner than WindowsApps wrapper icon
        if is_uwp && hwnd != 0 {
            if let Some(win_ico) = get_window_hicon(HWND(hwnd as *mut _)) {
                if let Some(url) = hicon_to_png_data_url(win_ico) {
                    return url;
                }
            }
        }

        let wpath = wide(exe_path);
        let mut shfi = SHFILEINFOW::default();
        let res = SHGetFileInfoW(
            wpath.as_ptr(),
            0,
            &mut shfi,
            std::mem::size_of::<SHFILEINFOW>() as u32,
            (SHGFI_ICON | SHGFI_LARGEICON).0,
        );
        if res != 0 && !shfi.hIcon.is_invalid() {
            let png = hicon_to_png_data_url(shfi.hIcon);
            let _ = DestroyIcon(shfi.hIcon);
            if let Some(url) = png {
                return url;
            }
        }

        if hwnd != 0 {
            if let Some(win_ico) = get_window_hicon(HWND(hwnd as *mut _)) {
                if let Some(url) = hicon_to_png_data_url(win_ico) {
                    return url;
                }
            }
        }
    }
    String::new()
}

#[cfg(windows)]
#[derive(Clone)]
struct LiveAppWindow {
    id: String,
    name: String,
    exe_path: String,
    hwnd: isize,
}

#[cfg(windows)]
unsafe fn is_valid_app_window(hwnd: HWND) -> bool {
    const DWMWA_CLOAKED: u32 = 14;
    if hwnd.0.is_null() || !IsWindowVisible(hwnd).as_bool() {
        return false;
    }
    let mut cloaked: u32 = 0;
    if DwmGetWindowAttribute(
        hwnd.0 as isize,
        DWMWA_CLOAKED,
        &mut cloaked as *mut _ as *mut std::ffi::c_void,
        std::mem::size_of::<u32>() as u32,
    ) == 0
        && cloaked != 0
    {
        return false;
    }
    let ex = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
    if (ex & WS_EX_TRANSPARENT.0) != 0 {
        return false;
    }
    if (ex & WS_EX_TOOLWINDOW.0) != 0 && (ex & WS_EX_APPWINDOW.0) == 0 {
        return false;
    }
    if (ex & WS_EX_APPWINDOW.0) == 0 {
        if let Ok(owner) = GetWindow(hwnd, GW_OWNER) {
            if !owner.0.is_null() {
                return false;
            }
        }
    }
    let cls = get_hwnd_class(hwnd);
    if matches!(
        cls.as_str(),
        "Progman"
            | "WorkerW"
            | "Shell_TrayWnd"
            | "Shell_SecondaryTrayWnd"
            | "Shell_InputSwitchTopLevelWindow"
            | "NotifyIconOverflowWindow"
            | "TopLevelWindowForOverflowXamlIsland"
            | "Windows.UI.Core.CoreWindow"
            | "EdgeUiInputTopWndClass"
            | "ApplicationManager_ImmersiveShellWindow"
    ) {
        return false;
    }
    let title = get_hwnd_title(hwnd);
    if title.trim().is_empty() && !cls.eq_ignore_ascii_case("ApplicationFrameWindow") {
        return false;
    }
    true
}

#[cfg(windows)]
unsafe extern "system" fn collect_apps_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let out = &mut *(lparam.0 as *mut Vec<LiveAppWindow>);
    if !is_valid_app_window(hwnd) {
        return BOOL(1);
    }
    if let Some(exe_path) = resolve_window_exe(hwnd) {
        let id = exe_path.to_ascii_lowercase();
        let title = get_hwnd_title(hwnd);
        let name = friendly_app_name(&exe_path, &title);
        out.push(LiveAppWindow {
            id,
            name,
            exe_path,
            hwnd: hwnd.0 as isize,
        });
    }
    BOOL(1)
}

#[cfg(windows)]
fn collect_open_windows_in_z_order() -> Vec<LiveAppWindow> {
    unsafe {
        let mut raw = Vec::with_capacity(24);
        let _ = EnumWindows(Some(collect_apps_cb), LPARAM(&mut raw as *mut _ as isize));
        raw
    }
}

#[cfg(windows)]
fn seed_common_windows_apps_if_needed(st: &mut RecentAppsState) {
    if st.entries.len() >= MAX_RETURN_RECENT {
        return;
    }
    let mut existing: HashSet<String> = st.entries.iter().map(|e| e.id.clone()).collect();
    let mut candidates: Vec<PathBuf> = Vec::new();

    candidates.push(PathBuf::from(r"C:\Windows\explorer.exe"));
    candidates.push(PathBuf::from(
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    ));
    candidates.push(PathBuf::from(
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    ));
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        candidates.push(PathBuf::from(&local).join(r"Programs\Microsoft VS Code\Code.exe"));
        candidates.push(PathBuf::from(&local).join(r"Microsoft\WindowsApps\wt.exe"));
    }
    candidates.push(PathBuf::from(r"C:\Windows\System32\notepad.exe"));
    candidates.push(PathBuf::from(r"C:\Windows\System32\mspaint.exe"));

    let base_ts = now_ms().saturating_sub(600_000);
    for (idx, p) in candidates.into_iter().enumerate() {
        if st.entries.len() >= MAX_RETURN_RECENT {
            break;
        }
        if !p.exists() {
            continue;
        }
        let exe_path = p.to_string_lossy().to_string();
        let id = exe_path.to_ascii_lowercase();
        if existing.contains(&id) || is_noise_process(&exe_path) {
            continue;
        }
        existing.insert(id.clone());
        let name = friendly_app_name(&exe_path, "");
        st.entries.push(PersistedRecentEntry {
            id,
            name,
            exe_path,
            last_used_ms: base_ts.saturating_sub((idx as u64) * 1000),
        });
    }
}

fn upsert_entry(st: &mut RecentAppsState, exe_path: String, name: String, ts: u64) {
    let id = exe_path.to_ascii_lowercase();
    if let Some(pos) = st.entries.iter().position(|e| e.id == id) {
        let mut item = st.entries.remove(pos);
        item.name = name;
        item.exe_path = exe_path;
        item.last_used_ms = ts.max(item.last_used_ms);
        st.entries.insert(0, item);
    } else {
        st.entries.insert(
            0,
            PersistedRecentEntry {
                id,
                name,
                exe_path,
                last_used_ms: ts,
            },
        );
    }
    st.entries.truncate(MAX_STORED_RECENT);
}

fn build_snapshot_locked(st: &mut RecentAppsState) -> Vec<RecentAppItem> {
    #[cfg(windows)]
    {
        load_persisted(st);
        let live_wins = collect_open_windows_in_z_order();

        let mut running_map: HashMap<String, LiveAppWindow> = HashMap::new();
        for w in &live_wins {
            running_map.entry(w.id.clone()).or_insert_with(|| w.clone());
        }

        // Seed from currently open top-order Windows apps if history has openings
        let mut order_seen = HashSet::new();
        let mut live_ordered = Vec::new();
        for w in &live_wins {
            if order_seen.insert(w.id.clone()) {
                live_ordered.push(w.clone());
            }
        }

        let base_ts = now_ms();
        // Ensure every live open window exists in persisted entries (placed in Z-order if missing)
        for (idx, w) in live_ordered.iter().enumerate() {
            if !st.entries.iter().any(|e| e.id == w.id) {
                st.entries.push(PersistedRecentEntry {
                    id: w.id.clone(),
                    name: w.name.clone(),
                    exe_path: w.exe_path.clone(),
                    last_used_ms: base_ts.saturating_sub(((idx as u64) + 1) * 5000),
                });
            }
        }
        seed_common_windows_apps_if_needed(st);

        // Sort strictly by most recent use, with live Z-order breaking ties
        st.entries.sort_by(|a, b| b.last_used_ms.cmp(&a.last_used_ms));
        st.entries.truncate(MAX_STORED_RECENT);

        let mut out = Vec::with_capacity(MAX_RETURN_RECENT);
        for entry in st.entries.iter().take(MAX_RETURN_RECENT) {
            let live = running_map.get(&entry.id);
            let hwnd = live.map(|w| w.hwnd).unwrap_or(0);
            let icon_data = if let Some(cached) = st.icons.get(&entry.id) {
                if cached.is_empty() && hwnd != 0 {
                    let fresh = extract_icon_for_app(&entry.exe_path, hwnd);
                    if !fresh.is_empty() {
                        st.icons.insert(entry.id.clone(), fresh.clone());
                    }
                    fresh
                } else {
                    cached.clone()
                }
            } else {
                let extracted = extract_icon_for_app(&entry.exe_path, hwnd);
                st.icons.insert(entry.id.clone(), extracted.clone());
                extracted
            };

            out.push(RecentAppItem {
                id: entry.id.clone(),
                name: entry.name.clone(),
                exe_path: entry.exe_path.clone(),
                running: live.is_some(),
                last_used_ms: entry.last_used_ms,
                icon_data,
            });
        }
        out
    }
    #[cfg(not(windows))]
    {
        let _ = st;
        Vec::new()
    }
}

pub fn get_recent_apps() -> Vec<RecentAppItem> {
    let mut st = state_lock().lock().unwrap_or_else(|e| e.into_inner());
    let snap = build_snapshot_locked(&mut st);
    save_persisted(&st.entries);
    snap
}

/// Called periodically by poller.rs to track Windows foreground app switches in real time.
/// Returns Some(top_apps) only when the top-4 order or running flags changed.
pub fn poll_foreground_change() -> Option<Vec<RecentAppItem>> {
    #[cfg(windows)]
    {
        let fg = unsafe { GetForegroundWindow() };
        if fg.0.is_null() {
            return None;
        }
        let fg_raw = fg.0 as isize;
        let now = now_ms();
        {
            let st = state_lock().lock().unwrap_or_else(|e| e.into_inner());
            if fg_raw == st.last_fg_hwnd && now.saturating_sub(st.last_poll_ms) < 4000 {
                return None;
            }
        }
        let valid = unsafe { is_valid_app_window(fg) };
        if !valid {
            return None;
        }
        let exe_path = unsafe { resolve_window_exe(fg) }?;
        let id = exe_path.to_ascii_lowercase();
        let title = unsafe { get_hwnd_title(fg) };
        let name = friendly_app_name(&exe_path, &title);

        let mut st = state_lock().lock().unwrap_or_else(|e| e.into_inner());
        load_persisted(&mut st);
        st.last_fg_hwnd = fg_raw;
        st.last_poll_ms = now;

        let changed_fg = st.last_fg_id != id;
        if changed_fg {
            st.last_fg_id = id.clone();
            upsert_entry(&mut st, exe_path, name, now);
            save_persisted(&st.entries);
        }

        let snap = build_snapshot_locked(&mut st);
        let sig = snap
            .iter()
            .map(|a| format!("{}:{}", a.id, if a.running { 1 } else { 0 }))
            .collect::<Vec<_>>()
            .join("|");
        if sig != st.last_emit_sig {
            st.last_emit_sig = sig;
            return Some(snap);
        }
        None
    }
    #[cfg(not(windows))]
    {
        None
    }
}

fn uwp_launch_target(exe_path: &str) -> Option<String> {
    let fname = Path::new(exe_path)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match fname.as_str() {
        "windowsterminal.exe" | "wt.exe" => Some("wt.exe".to_string()),
        "calculatorapp.exe" => Some("calc.exe".to_string()),
        "systemsettings.exe" => Some("ms-settings:".to_string()),
        "screensketch.exe" | "snippingtool.exe" => Some("ms-screenclip:".to_string()),
        "spotify.exe" if exe_path.to_ascii_lowercase().contains("\\windowsapps\\") => {
            Some("spotify:".to_string())
        }
        s if s.contains("whatsapp")
            && exe_path.to_ascii_lowercase().contains("\\windowsapps\\") =>
        {
            Some("whatsapp:".to_string())
        }
        _ => None,
    }
}

pub fn open_recent_app(exe_path: &str) -> Result<Vec<RecentAppItem>, String> {
    #[cfg(windows)]
    {
        let target_id = exe_path.trim().to_ascii_lowercase();
        if target_id.is_empty() {
            return Err("empty executable path".to_string());
        }

        let live_wins = collect_open_windows_in_z_order();
        let mut focused = false;
        if let Some(win) = live_wins.into_iter().find(|w| w.id == target_id) {
            unsafe {
                let hwnd = HWND(win.hwnd as *mut _);
                let _ = AllowSetForegroundWindow(ASFW_ANY);
                if IsIconic(hwnd).as_bool() {
                    let _ = ShowWindow(hwnd, SW_RESTORE);
                }
                let cur_tid = GetCurrentThreadId();
                let mut fg_tid: u32 = 0;
                let fg_hwnd = GetForegroundWindow();
                if !fg_hwnd.0.is_null() {
                    fg_tid = GetWindowThreadProcessId(fg_hwnd, None);
                }
                let attached = fg_tid != 0 && fg_tid != cur_tid
                    && AttachThreadInput(cur_tid, fg_tid, true).as_bool();
                let _ = BringWindowToTop(hwnd);
                let _ = SetForegroundWindow(hwnd);
                if attached {
                    let _ = AttachThreadInput(cur_tid, fg_tid, false);
                }
                focused = true;
            }
        }

        if !focused {
            let launch_target = uwp_launch_target(exe_path).unwrap_or_else(|| exe_path.to_string());
            let mut launched = unsafe {
                let op_w = wide("open");
                let target_w = wide(&launch_target);
                let h = ShellExecuteW(
                    HWND::default(),
                    PCWSTR(op_w.as_ptr()),
                    PCWSTR(target_w.as_ptr()),
                    PCWSTR::null(),
                    PCWSTR::null(),
                    SW_SHOWNORMAL,
                );
                (h.0 as isize) > 32
            };
            if !launched && launch_target != exe_path {
                launched = unsafe {
                    let op_w = wide("open");
                    let target_w = wide(exe_path);
                    let h = ShellExecuteW(
                        HWND::default(),
                        PCWSTR(op_w.as_ptr()),
                        PCWSTR(target_w.as_ptr()),
                        PCWSTR::null(),
                        PCWSTR::null(),
                        SW_SHOWNORMAL,
                    );
                    (h.0 as isize) > 32
                };
            }
            if !launched {
                return Err(format!("Failed to launch {}", exe_path));
            }
        }

        let mut st = state_lock().lock().unwrap_or_else(|e| e.into_inner());
        load_persisted(&mut st);
        let name = friendly_app_name(exe_path, "");
        upsert_entry(&mut st, exe_path.to_string(), name, now_ms());
        save_persisted(&st.entries);
        Ok(build_snapshot_locked(&mut st))
    }
    #[cfg(not(windows))]
    {
        let _ = exe_path;
        Ok(Vec::new())
    }
}
