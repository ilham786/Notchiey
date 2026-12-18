mod config;
mod extra_peeks;
mod lyrics_http;
mod media;
mod notifications;
mod poller;
mod recent_apps;
mod shelf;
mod shortcuts;
mod state;
mod system_stats;
mod updater_sys;
mod window_manager;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use config::debug_log;
use config::{
    apply_autostart, get_config_dir, load_config_from_disk, resolve_language, save_config_to_disk,
    AppConfig, MonitorItem, ShelfItem, ShortcutItem, TodoItem,
};
use media::MediaPayload;
use serde::Serialize;
use state::{LyricsSyncState, SharedState};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, DragDropEvent, Emitter, Manager, State, WebviewWindow, WindowEvent,
};
use window_manager::{
    enumerate_monitors, reconcile_notch_windows, set_pinned_for_window, set_text_input_for_window,
    show_control_center_safe, CONTROL_HWND, NOTCH_REVEAL_DELAY_MS, NOTCH_USER_HIDDEN,
    PINNED_NOTCH_HWND,
};

#[cfg(windows)]
use config::{is_packaged_app, query_packaged_startup, wide};
#[cfg(windows)]
use window_manager::{
    apply_control_window_backdrop, get_hwnd, get_window_dpi_scale, position_notch_on_monitor,
    reposition_all_notches, restore_all_notch_wndprocs, set_hwnd_click_through,
};
#[cfg(windows)]
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::HWND,
        Media::Audio::{
            eConsole, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator,
            MMDeviceEnumerator,
        },
        System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED},
        UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
    },
};

#[derive(Clone, Serialize)]
struct VolumeResponse {
    volume: u32,
    muted: bool,
}

#[derive(Clone, Serialize)]
struct HttpResponse {
    status: u32,
    body: String,
}

#[derive(Clone, Serialize)]
struct UninstallInfo {
    channel: String,
    install_dir: String,
    exe_path: String,
    uninstaller_target: String,
    data_dir: String,
    data_size_kb: u64,
    cache_dir: String,
    cache_size_kb: u64,
    autostart_enabled: bool,
    uninstaller_found: bool,
}

#[cfg(windows)]
#[link(name = "wininet")]
extern "system" {
    fn InternetOpenW(
        lpsz_agent: *const u16,
        dw_access_type: u32,
        lpsz_proxy: *const u16,
        lpsz_proxy_bypass: *const u16,
        dw_flags: u32,
    ) -> isize;
    fn InternetOpenUrlW(
        h_internet: isize,
        lpsz_url: *const u16,
        lpsz_headers: *const u16,
        dw_headers_length: u32,
        dw_flags: u32,
        dw_context: usize,
    ) -> isize;
    fn HttpQueryInfoW(
        h_request: isize,
        dw_info_level: u32,
        lpv_buffer: *mut std::ffi::c_void,
        lpdw_buffer_length: *mut u32,
        lpdw_index: *mut u32,
    ) -> i32;
    fn InternetReadFile(
        h_file: isize,
        lp_buffer: *mut u8,
        dw_number_of_bytes_to_read: u32,
        lpdw_number_of_bytes_read: *mut u32,
    ) -> i32;
    fn InternetCloseHandle(h_internet: isize) -> i32;
    fn InternetSetOptionW(
        h_internet: isize,
        dw_option: u32,
        lpb_buffer: *const std::ffi::c_void,
        dw_buffer_length: u32,
    ) -> i32;
}

#[cfg(windows)]
fn shell_open(target: &str) {
    unsafe {
        let op = wide("open");
        let file = wide(target);
        let _ = ShellExecuteW(
            HWND::default(),
            PCWSTR(op.as_ptr()),
            PCWSTR(file.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        );
    }
}

fn tray_labels(lang: &str, hidden: bool) -> (&'static str, &'static str, &'static str) {
    match resolve_language(lang).as_str() {
        "id" => (
            if hidden {
                "Tampilkan Notch"
            } else {
                "Sembunyikan Notch"
            },
            "Buka Control Center",
            "Keluar Notchiey",
        ),
        "ja" => (
            if hidden {
                "Notch を表示"
            } else {
                "Notch を隠す"
            },
            "コントロールセンターを開く",
            "Notchiey を終了",
        ),
        "ko" => (
            if hidden {
                "Notch 표시"
            } else {
                "Notch 숨기기"
            },
            "제어 센터 열기",
            "Notchiey 종료",
        ),
        "zh-CN" => (
            if hidden {
                "显示 Notch"
            } else {
                "隐藏 Notch"
            },
            "打开控制中心",
            "退出 Notchiey",
        ),
        "zh-TW" => (
            if hidden {
                "顯示 Notch"
            } else {
                "隱藏 Notch"
            },
            "開啟控制中心",
            "結束 Notchiey",
        ),
        "ms" => (
            if hidden {
                "Tunjuk Notch"
            } else {
                "Sembunyi Notch"
            },
            "Buka Pusat Kawalan",
            "Keluar Notchiey",
        ),
        "es" => (
            if hidden {
                "Mostrar Notch"
            } else {
                "Ocultar Notch"
            },
            "Abrir Centro de control",
            "Salir de Notchiey",
        ),
        "de" => (
            if hidden {
                "Notch anzeigen"
            } else {
                "Notch ausblenden"
            },
            "Kontrollzentrum öffnen",
            "Notchiey beenden",
        ),
        "nl" => (
            if hidden {
                "Notch tonen"
            } else {
                "Notch verbergen"
            },
            "Bedieningspaneel openen",
            "Notchiey afsluiten",
        ),
        "fr" => (
            if hidden {
                "Afficher Notch"
            } else {
                "Masquer Notch"
            },
            "Ouvrir le Centre de contrôle",
            "Quitter Notchiey",
        ),
        "ru" => (
            if hidden {
                "Показать Notch"
            } else {
                "Скрыть Notch"
            },
            "Открыть Центр управления",
            "Выход из Notchiey",
        ),
        _ => (
            if hidden { "Show Notch" } else { "Hide Notch" },
            "Open Control Center",
            "Quit Notchiey",
        ),
    }
}

#[cfg(feature = "self-updater")]
fn tray_update_label(lang: &str) -> &'static str {
    match resolve_language(lang).as_str() {
        "id" => "Cek Pembaruan",
        "ja" => "アップデートを確認",
        "ko" => "업데이트 확인",
        "zh-CN" => "检查更新",
        "zh-TW" => "檢查更新",
        "ms" => "Semak Kemas Kini",
        "es" => "Buscar actualizaciones",
        "de" => "Nach Updates suchen",
        "nl" => "Controleren op updates",
        "fr" => "Rechercher des mises à jour",
        "ru" => "Проверить обновления",
        "hi" => "अपडेट जांचें",
        _ => "Check for Updates",
    }
}

fn build_tray_menu(app: &AppHandle, lang: &str) -> tauri::Result<Menu<tauri::Wry>> {
    let hidden = NOTCH_USER_HIDDEN.load(Ordering::SeqCst);
    let (lbl_toggle, lbl_open, lbl_quit) = tray_labels(lang, hidden);
    let toggle_item = MenuItem::with_id(app, "toggle_notch", lbl_toggle, true, None::<&str>)?;
    let open_item = MenuItem::with_id(app, "open_ctrl", lbl_open, true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "quit", lbl_quit, true, None::<&str>)?;
    #[cfg(all(windows, feature = "self-updater"))]
    if !is_packaged_app() {
        let lbl_upd = tray_update_label(lang);
        let upd_item = MenuItem::with_id(app, "check_updates", lbl_upd, true, None::<&str>)?;
        return Menu::with_items(app, &[&toggle_item, &open_item, &upd_item, &sep, &quit_item]);
    }
    Menu::with_items(app, &[&toggle_item, &open_item, &sep, &quit_item])
}

fn apply_tray_language(app: &AppHandle, lang: &str) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        if let Ok(menu) = build_tray_menu(app, lang) {
            let _ = tray.set_menu(Some(menu));
        }
    }
}

// === CONFIG & SYSTEM COMMANDS ===

static UNINSTALLING: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn get_config(state: State<'_, SharedState>) -> AppConfig {
    state.0.config.lock().unwrap().clone()
}

#[derive(Clone, serde::Deserialize, serde::Serialize, Debug, Default)]
pub struct GlassPreviewPatch {
    pub theme_preset: Option<String>,
    pub custom_c1: Option<String>,
    pub custom_c2: Option<String>,
    pub custom_c3: Option<String>,
    pub bg_backdrop: Option<String>,
    pub bg_opacity: Option<f32>,
    pub notch_bg_opacity: Option<f32>,
    pub comp_opacity: Option<f32>,
    pub comp_blur: Option<f32>,
    pub btn_opacity: Option<f32>,
    pub btn_blur: Option<f32>,
    pub glass_rim: Option<f32>,
}

/// Fast zero-disk-write live preview for appearance sliders & color pickers.
#[tauri::command]
fn preview_glass_live(app: AppHandle, state: State<'_, SharedState>, patch: GlassPreviewPatch) {
    if UNINSTALLING.load(Ordering::SeqCst) {
        return;
    }
    let (backdrop_changed, mode, preview_payload) = {
        let mut cfg = state.0.config.lock().unwrap();
        let prev_bd = cfg.bg_backdrop.clone();
        if let Some(v) = patch.theme_preset {
            cfg.theme_preset = v;
        }
        if let Some(v) = patch.custom_c1 {
            cfg.custom_c1 = v;
        }
        if let Some(v) = patch.custom_c2 {
            cfg.custom_c2 = v;
        }
        if let Some(v) = patch.custom_c3 {
            cfg.custom_c3 = v;
        }
        if let Some(v) = patch.bg_backdrop {
            cfg.bg_backdrop = v;
        }
        if let Some(v) = patch.bg_opacity {
            cfg.bg_opacity = v;
        }
        if let Some(v) = patch.notch_bg_opacity {
            cfg.notch_bg_opacity = v;
        }
        if let Some(v) = patch.comp_opacity {
            cfg.comp_opacity = v;
        }
        if let Some(v) = patch.comp_blur {
            cfg.comp_blur = v;
        }
        if let Some(v) = patch.btn_opacity {
            cfg.btn_opacity = v;
        }
        if let Some(v) = patch.btn_blur {
            cfg.btn_blur = v;
        }
        if let Some(v) = patch.glass_rim {
            cfg.glass_rim = v;
        }
        cfg.sanitize();
        let bd_changed = cfg.bg_backdrop != prev_bd && !cfg.ctrl_solid_dark;
        let bd_mode = cfg.bg_backdrop.clone();
        let mini = GlassPreviewPatch {
            theme_preset: Some(cfg.theme_preset.clone()),
            custom_c1: Some(cfg.custom_c1.clone()),
            custom_c2: Some(cfg.custom_c2.clone()),
            custom_c3: Some(cfg.custom_c3.clone()),
            bg_backdrop: Some(cfg.bg_backdrop.clone()),
            bg_opacity: Some(cfg.bg_opacity),
            notch_bg_opacity: Some(cfg.notch_bg_opacity),
            comp_opacity: Some(cfg.comp_opacity),
            comp_blur: Some(cfg.comp_blur),
            btn_opacity: Some(cfg.btn_opacity),
            btn_blur: Some(cfg.btn_blur),
            glass_rim: Some(cfg.glass_rim),
        };
        (bd_changed, bd_mode, mini)
    };

    if backdrop_changed {
        let app_c = app.clone();
        let _ = app.run_on_main_thread(move || {
            #[cfg(windows)]
            if let Some(ctrl) = app_c.get_webview_window("control") {
                apply_control_window_backdrop(&ctrl, &mode);
            }
        });
    }

    for label in app.webview_windows().keys() {
        if label.starts_with("notch-") {
            let _ = app.emit_to(label, "glass-preview", &preview_payload);
        }
    }
}

#[tauri::command]
fn save_full_config(app: AppHandle, state: State<'_, SharedState>, mut new_cfg: AppConfig) {
    if UNINSTALLING.load(Ordering::SeqCst) {
        return;
    }
    new_cfg.sanitize();
    let (prev_autostart, prev_mon_mode, prev_mon_list, prev_backdrop, prev_ctrl_solid, prev_pos) = {
        let mut cfg = state.0.config.lock().unwrap();
        let calendar_json = std::mem::take(&mut cfg.calendar_json);
        let prev_auto = cfg.start_with_windows;
        let prev_mode = cfg.monitor_mode.clone();
        let prev_list = cfg.selected_monitors.clone();
        let prev_bd = cfg.bg_backdrop.clone();
        let prev_cs = cfg.ctrl_solid_dark;
        let prev_p = cfg.notch_position.clone();
        new_cfg.ui_comfort_migrated = true;

        *cfg = new_cfg;
        cfg.calendar_json = calendar_json;
        save_config_to_disk(&cfg);
        (prev_auto, prev_mode, prev_list, prev_bd, prev_cs, prev_p)
    };

    let snapshot = state.0.config.lock().unwrap().clone();
    state.sync_runtime(&snapshot);

    if snapshot.start_with_windows != prev_autostart {
        apply_autostart(snapshot.start_with_windows);
    }
    apply_tray_language(&app, &snapshot.language);

    if snapshot.bg_backdrop != prev_backdrop || snapshot.ctrl_solid_dark != prev_ctrl_solid {
        let app_c = app.clone();
        let mode = if snapshot.ctrl_solid_dark {
            "none".to_string()
        } else {
            snapshot.bg_backdrop.clone()
        };
        let _ = app.run_on_main_thread(move || {
            #[cfg(windows)]
            if let Some(ctrl) = app_c.get_webview_window("control") {
                apply_control_window_backdrop(&ctrl, &mode);
            }
        });
    }

    // WAJIB di background thread (bukan run_on_main_thread) agar WebView2 tidak deadlock
    let active_notch_count = app
        .webview_windows()
        .keys()
        .filter(|k| k.starts_with("notch-"))
        .count();
    if snapshot.monitor_mode != prev_mon_mode
        || snapshot.selected_monitors != prev_mon_list
        || (snapshot.monitor_mode == "primary" && active_notch_count > 1)
    {
        let app_r = app.clone();
        let st_r = state.inner().clone();
        std::thread::spawn(move || {
            reconcile_notch_windows(&app_r, &st_r);
        });
    } else if snapshot.notch_position != prev_pos {
        reposition_all_notches(&app, state.inner());
    }

    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn close_control_center(app: AppHandle) {
    CONTROL_HWND.store(0, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("control") {
        let _ = win.destroy();
    }
}

#[tauri::command]
fn get_monitors() -> Vec<MonitorItem> {
    enumerate_monitors()
}

#[tauri::command]
fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
fn get_app_logo() -> String {
    let bytes = include_bytes!("../icons/128x128@2x.png");
    format!("data:image/png;base64,{}", BASE64.encode(bytes))
}

#[tauri::command]
fn get_install_channel() -> String {
    #[cfg(windows)]
    {
        if is_packaged_app() {
            return "msix".to_string();
        }
    }
    "exe".to_string()
}

#[tauri::command]
fn open_external_url(url: String) {
    #[cfg(windows)]
    shell_open(&url);
    #[cfg(not(windows))]
    let _ = url;
}

#[tauri::command]
fn open_config_folder() {
    let dir = get_config_dir();
    #[cfg(windows)]
    shell_open(&dir.to_string_lossy());
    #[cfg(not(windows))]
    let _ = dir;
}

#[tauri::command]
fn launch_update_and_exit(app: AppHandle, url: String) {
    #[cfg(all(windows, feature = "self-updater"))]
    {
        if !is_packaged_app() {
            shell_open(&url);
            app.exit(0);
            return;
        }
    }
    let _ = (&app, &url);
}

#[cfg(all(windows, not(feature = "store")))]
fn find_local_uninstaller(exe_dir: &std::path::Path) -> Option<std::path::PathBuf> {
    for name in [
        "uninstall.exe",
        "Uninstall.exe",
        "Uninstall Notchiey.exe",
        "unins000.exe",
    ] {
        let cand = exe_dir.join(name);
        if cand.is_file() {
            return Some(cand);
        }
    }
    None
}

#[cfg(all(windows, not(feature = "store")))]
fn extract_reg_str(txt: &str) -> Option<String> {
    for ql in txt.lines() {
        if let Some(pos) = ql.find("REG_EXPAND_SZ") {
            let val = ql[pos + 13..].trim();
            if !val.is_empty() {
                return Some(val.to_string());
            }
        } else if let Some(pos) = ql.find("REG_SZ") {
            let val = ql[pos + 6..].trim();
            if !val.is_empty() {
                return Some(val.to_string());
            }
        }
    }
    None
}

#[cfg(all(windows, not(feature = "store")))]
fn query_registry_uninstall_string() -> Option<String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let direct_keys = [
        r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Notchiey",
        r"HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\Notchiey",
        r"HKLM\Software\Wow6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Notchiey",
    ];
    for dk in direct_keys {
        for val_name in ["QuietUninstallString", "UninstallString"] {
            if let Ok(q) = std::process::Command::new("reg.exe")
                .args(["query", dk, "/v", val_name])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
            {
                if q.status.success() {
                    if let Some(s) = extract_reg_str(&String::from_utf8_lossy(&q.stdout)) {
                        return Some(s);
                    }
                }
            }
        }
    }

    let roots = [
        r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall",
        r"HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall",
        r"HKLM\Software\Wow6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
    ];
    for root in roots {
        let Ok(out) = std::process::Command::new("reg.exe")
            .args(["query", root, "/s", "/f", "Notchiey", "/d"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        else {
            continue;
        };
        let text = String::from_utf8_lossy(&out.stdout);
        let mut cur_key: Option<String> = None;
        for line in text.lines() {
            let trimmed = line.trim();
            if trimmed.starts_with("HKEY_") {
                cur_key = Some(trimmed.to_string());
            } else if trimmed.starts_with("DisplayName") && trimmed.contains("Notchiey") {
                if let Some(ref k) = cur_key {
                    for val_name in ["QuietUninstallString", "UninstallString"] {
                        if let Ok(q) = std::process::Command::new("reg.exe")
                            .args(["query", k, "/v", val_name])
                            .creation_flags(CREATE_NO_WINDOW)
                            .output()
                        {
                            if q.status.success() {
                                if let Some(s) =
                                    extract_reg_str(&String::from_utf8_lossy(&q.stdout))
                                {
                                    return Some(s);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    None
}

#[cfg(windows)]
fn is_autostart_registered() -> bool {
    if is_packaged_app() {
        return query_packaged_startup().unwrap_or(false);
    }
    #[cfg(feature = "store")]
    {
        false
    }
    #[cfg(not(feature = "store"))]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let has_run = std::process::Command::new("reg.exe")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "Notchiey",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);
        if !has_run {
            return false;
        }
        if let Ok(app_out) = std::process::Command::new("reg.exe")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run",
                "/v",
                "Notchiey",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            if app_out.status.success() {
                let txt = String::from_utf8_lossy(&app_out.stdout).to_ascii_lowercase();
                // First byte 03 means disabled in Windows Task Manager Startup Apps
                if let Some(pos) = txt.find("reg_binary") {
                    let hex = txt[pos + 10..].trim();
                    if hex.starts_with("03") || hex.starts_with("01") {
                        return false;
                    }
                }
            }
        }
        true
    }
}

fn get_cache_dir() -> PathBuf {
    let local = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(local).join("com.notchiey.app")
}

fn dir_size_bytes(dir: &std::path::Path) -> u64 {
    let mut total = 0u64;
    let Ok(rd) = std::fs::read_dir(dir) else {
        return 0;
    };
    for entry in rd.flatten() {
        if let Ok(meta) = entry.metadata() {
            if meta.is_file() {
                total = total.saturating_add(meta.len());
            } else if meta.is_dir() {
                total = total.saturating_add(dir_size_bytes(&entry.path()));
            }
        }
    }
    total
}

#[tauri::command]
fn get_uninstall_info(state: State<'_, SharedState>) -> UninstallInfo {
    let exe_pb = std::env::current_exe().unwrap_or_default();
    let install_dir_pb = exe_pb.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    let data_dir_pb = get_config_dir();
    let cache_dir_pb = get_cache_dir();
    let data_size_kb = (dir_size_bytes(&data_dir_pb) + 1023) / 1024;
    let cache_size_kb = (dir_size_bytes(&cache_dir_pb) + 1023) / 1024;
    let cfg_autostart = state
        .0
        .config
        .lock()
        .map(|c| c.start_with_windows)
        .unwrap_or(false);

    #[cfg(all(windows, feature = "store"))]
    let (channel, uninstaller_found, uninstaller_target, autostart_enabled) = {
        let reg_active = is_autostart_registered();
        (
            "msix".to_string(),
            true,
            "Microsoft Store AppX Package (ILHAMFAROOQUE.Notchiey)".to_string(),
            cfg_autostart || reg_active,
        )
    };
    #[cfg(all(windows, not(feature = "store")))]
    let (channel, uninstaller_found, uninstaller_target, autostart_enabled) = {
        let reg_active = is_autostart_registered();
        if is_packaged_app() {
            (
                "msix".to_string(),
                true,
                "Microsoft Store AppX Package (ILHAMFAROOQUE.Notchiey)".to_string(),
                cfg_autostart || reg_active,
            )
        } else if cfg!(debug_assertions) {
            (
                "dev".to_string(),
                false,
                "Development Workspace (source preserved)".to_string(),
                cfg_autostart || reg_active,
            )
        } else if let Some(loc) = find_local_uninstaller(&install_dir_pb) {
            (
                "nsis".to_string(),
                true,
                loc.to_string_lossy().to_string(),
                cfg_autostart || reg_active,
            )
        } else if let Some(reg_uninst) = query_registry_uninstall_string() {
            let is_msi = reg_uninst.to_ascii_lowercase().contains("msiexec");
            (
                if is_msi { "msi" } else { "nsis" }.to_string(),
                true,
                reg_uninst,
                cfg_autostart || reg_active,
            )
        } else {
            (
                "portable".to_string(),
                true,
                format!("Direct removal: {}", exe_pb.to_string_lossy()),
                cfg_autostart || reg_active,
            )
        }
    };
    #[cfg(not(windows))]
    let (channel, uninstaller_found, uninstaller_target, autostart_enabled) = (
        "portable".to_string(),
        false,
        exe_pb.to_string_lossy().to_string(),
        cfg_autostart,
    );

    UninstallInfo {
        channel,
        install_dir: install_dir_pb.to_string_lossy().to_string(),
        exe_path: exe_pb.to_string_lossy().to_string(),
        uninstaller_target,
        data_dir: data_dir_pb.to_string_lossy().to_string(),
        data_size_kb,
        cache_dir: cache_dir_pb.to_string_lossy().to_string(),
        cache_size_kb,
        autostart_enabled,
        uninstaller_found,
    }
}

#[tauri::command]
fn uninstall_cleanup_startup(
    app: AppHandle,
    state: State<'_, SharedState>,
) -> Result<String, String> {
    {
        if let Ok(mut cfg) = state.0.config.lock() {
            cfg.start_with_windows = false;
            save_config_to_disk(&cfg);
        }
    }
    apply_autostart(false);

    #[cfg(windows)]
    {
        #[cfg(not(feature = "store"))]
        if !is_packaged_app() {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;

            let _ = std::process::Command::new("reg.exe")
                .args([
                    "delete",
                    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run",
                    "/v",
                    "Notchiey",
                    "/f",
                ])
                .creation_flags(CREATE_NO_WINDOW)
                .output();

            // Remove Desktop and Start Menu shortcuts belonging to Notchiey
            if let Ok(up) = std::env::var("USERPROFILE") {
                let desk = PathBuf::from(&up).join("Desktop").join("Notchiey.lnk");
                let _ = std::fs::remove_file(desk);
            }
            if let Ok(appd) = std::env::var("APPDATA") {
                let sm_root = PathBuf::from(&appd)
                    .join("Microsoft")
                    .join("Windows")
                    .join("Start Menu")
                    .join("Programs");
                let _ = std::fs::remove_file(sm_root.join("Notchiey.lnk"));
                let _ = std::fs::remove_dir_all(sm_root.join("Notchiey"));
            }
        }

        restore_all_notch_wndprocs();
    }

    // Hide active Notch overlay windows cleanly while keeping Control Center visible for live progress
    let labels: Vec<String> = state
        .0
        .notches
        .lock()
        .map(|m| m.keys().cloned().collect())
        .unwrap_or_default();
    for lbl in labels {
        if let Some(w) = app.get_webview_window(&lbl) {
            let _ = w.hide();
        }
    }
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_visible(false);
    }

    Ok("startup_and_shortcuts_cleaned".to_string())
}

#[tauri::command]
fn uninstall_cleanup_data(remove_data: bool, clear_cache: bool) -> Result<String, String> {
    // Only remove unlocked files pre-exit; locked WebView2 cache and final %AppData%\Notchiey dir
    // are guaranteed to be wiped cleanly by the detached post-exit worker in uninstall_execute_removal.
    if remove_data {
        let dir = get_config_dir();
        if dir.exists() {
            let _ = std::fs::remove_file(dir.join("config.json"));
            let _ = std::fs::remove_file(dir.join("debug.log"));
            let _ = std::fs::remove_dir_all(dir.join("shelf"));
            let _ = std::fs::remove_dir_all(&dir);
        }
    }
    if clear_cache {
        let cache = get_cache_dir();
        if cache.exists() {
            let _ = std::fs::remove_dir_all(&cache);
        }
    }
    Ok("data_step_done".to_string())
}

#[cfg(all(windows, not(feature = "store")))]
fn ps_sq(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

#[tauri::command]
fn uninstall_execute_removal(
    app: AppHandle,
    remove_data: bool,
    clear_cache: bool,
    silent: bool,
) -> Result<String, String> {
    UNINSTALLING.store(true, Ordering::SeqCst);

    #[cfg(windows)]
    if is_packaged_app() {
        let _ = (clear_cache, silent);
        if remove_data {
            let dir = get_config_dir();
            if dir.exists() {
                let _ = std::fs::remove_dir_all(&dir);
            }
        }
        shell_open("ms-settings:installed-apps");
        let app_exit = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(260));
            app_exit.exit(0);
        });
        return Ok("store_uninstall_opened".to_string());
    }

    #[cfg(all(windows, not(feature = "store")))]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        const DETACHED_PROCESS: u32 = 0x0000_0008;

        let pid = std::process::id();
        let exe_pb = std::env::current_exe().unwrap_or_default();
        let exe_dir = exe_pb.parent().map(|p| p.to_path_buf()).unwrap_or_default();
        let exe_str = exe_pb.to_string_lossy().to_string();
        let exe_dir_str = exe_dir.to_string_lossy().to_string();
        let data_str = std::env::var("APPDATA")
            .map(|b| PathBuf::from(b).join("Notchiey"))
            .unwrap_or_else(|_| get_config_dir())
            .to_string_lossy()
            .to_string();
        let cache_str = get_cache_dir().to_string_lossy().to_string();

        let local_uninst = find_local_uninstaller(&exe_dir)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default();
        let reg_uninst = if local_uninst.is_empty() && !is_packaged_app() && !cfg!(debug_assertions)
        {
            query_registry_uninstall_string().unwrap_or_default()
        } else {
            String::new()
        };

        let _ = silent;
        let is_packaged = is_packaged_app();
        let is_debug = cfg!(debug_assertions);
        let install_dir_owned = exe_dir
            .file_name()
            .and_then(|n| n.to_str())
            .map(|n| n.eq_ignore_ascii_case("Notchiey"))
            .unwrap_or(false);

        let mut ps_lines = vec![
            "$ErrorActionPreference = 'SilentlyContinue'".to_string(),
            format!("$targetPid = {pid}"),
            format!("$exePath = {}", ps_sq(&exe_str)),
            format!("$exeDir = {}", ps_sq(&exe_dir_str)),
            format!("$localUninst = {}", ps_sq(&local_uninst)),
            format!("$regUninst = {}", ps_sq(&reg_uninst)),
            format!("$dataDir = {}", ps_sq(&data_str)),
            format!("$cacheDir = {}", ps_sq(&cache_str)),
            format!("$removeData = ${}", if remove_data { "true" } else { "false" }),
            format!("$clearCache = ${}", if clear_cache { "true" } else { "false" }),
            format!("$isPackaged = ${}", if is_packaged { "true" } else { "false" }),
            format!("$isDebug = ${}", if is_debug { "true" } else { "false" }),
            format!("$dirOwned = ${}", if install_dir_owned { "true" } else { "false" }),
            "Set-Location $env:TEMP".to_string(),
            // Wait up to 6s for app_exit.exit(0) to finish naturally, then ensure all Notchiey instances & WebView2 locks are released
            "for ($i = 0; $i -lt 30; $i++) { if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) { break }; Start-Sleep -Milliseconds 200 }".to_string(),
            "Get-Process -Name 'notchiey' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue".to_string(),
            "Start-Sleep -Milliseconds 650".to_string(),
            // Helper to retry directory removal after WebView2 releases file handles
            "function Remove-DirRetry([string]$p) { if (-not $p -or -not (Test-Path -LiteralPath $p)) { return }; for ($r = 0; $r -lt 6; $r++) { Remove-Item -LiteralPath $p -Recurse -Force -ErrorAction SilentlyContinue; if (-not (Test-Path -LiteralPath $p)) { break }; Start-Sleep -Milliseconds 350 } }".to_string(),
        ];

        if is_packaged {
            ps_lines.push("Get-AppxPackage | Where-Object { $_.PackageFamilyName -like '*Notchiey*' -or $_.Name -eq 'com.notchiey.app' } | Remove-AppxPackage -ErrorAction SilentlyContinue".to_string());
        } else if !is_debug {
            // Run NSIS uninstaller cleanly in-process (/S _?=exeDir) so Start-Process -Wait finishes completely,
            // falling back to MSI or Registry uninstall strings cleanly, then sweeping any leftover dir/registry keys.
            ps_lines.push(r#"if ($localUninst -and (Test-Path -LiteralPath $localUninst)) {
  $uProc = Start-Process -FilePath $localUninst -ArgumentList @('/S', "_?=$exeDir") -WindowStyle Hidden -PassThru -ErrorAction SilentlyContinue
  if ($uProc) { $null = $uProc.WaitForExit(45000) }
} elseif ($regUninst) {
  if ($regUninst -match 'msiexec' -and $regUninst -match '(\{[0-9A-Fa-f-]+\})') {
    $null = Start-Process -FilePath 'msiexec.exe' -ArgumentList @("/X$($Matches[1])", '/qn', '/norestart') -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
  } else {
    $cleanCmd = $regUninst.Trim().Trim('"')
    if (Test-Path -LiteralPath $cleanCmd) {
      $null = Start-Process -FilePath $cleanCmd -ArgumentList @('/S') -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
    }
  }
}"#.to_string());
            ps_lines.push(r#"Start-Sleep -Milliseconds 350
if ($exePath -and (Test-Path -LiteralPath $exePath)) { Remove-Item -LiteralPath $exePath -Force -ErrorAction SilentlyContinue }
if ($localUninst -and (Test-Path -LiteralPath $localUninst)) { Remove-Item -LiteralPath $localUninst -Force -ErrorAction SilentlyContinue }
if ($dirOwned) { Remove-DirRetry $exeDir }
foreach ($rk in @(
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Notchiey',
  'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Notchiey',
  'HKLM:\Software\Wow6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Notchiey'
)) { if (Test-Path $rk) { Remove-Item -Path $rk -Recurse -Force -ErrorAction SilentlyContinue } }
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'Notchiey' -ErrorAction SilentlyContinue
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run' -Name 'Notchiey' -ErrorAction SilentlyContinue
$lnkTargets = @(
  (Join-Path $env:USERPROFILE 'Desktop\Notchiey.lnk'),
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Notchiey.lnk'),
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Notchiey'),
  (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\Notchiey.lnk'),
  (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\Notchiey')
)
foreach ($lt in $lnkTargets) { if (Test-Path -LiteralPath $lt) { Remove-Item -LiteralPath $lt -Recurse -Force -ErrorAction SilentlyContinue } }"#.to_string());
        }

        ps_lines.push("if ($clearCache) { Remove-DirRetry $cacheDir }".to_string());
        ps_lines.push("if ($removeData) { Remove-DirRetry $dataDir }".to_string());
        ps_lines.push(
            "Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue"
                .to_string(),
        );

        let tmp_ps1 = std::env::temp_dir().join(format!("notchiey_uninst_{pid}.ps1"));
        std::fs::write(&tmp_ps1, ps_lines.join("\r\n"))
            .map_err(|e| format!("Could not write cleanup script: {e}"))?;

        std::process::Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-WindowStyle",
                "Hidden",
                "-File",
                &tmp_ps1.to_string_lossy(),
            ])
            .current_dir(std::env::temp_dir())
            .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
            .spawn()
            .map_err(|e| format!("Failed to start removal worker: {e}"))?;
    }

    #[cfg(any(not(windows), feature = "store"))]
    let _ = (remove_data, clear_cache, silent);

    let app_exit = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(260));
        app_exit.exit(0);
    });

    Ok("removal_started".to_string())
}

#[tauri::command]
fn trigger_update_window(app: AppHandle, state: State<'_, SharedState>, is_forced: bool) {
    show_control_center_safe(&app, state.inner());
    if is_forced {
        let app_c = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(250));
            if let Some(w) = app_c.get_webview_window("control") {
                let _ = w.set_always_on_top(true);
            }
        });
    }
}

// === NOTCH WINDOW & WIDGET SYNC COMMANDS ===

#[tauri::command]
fn notch_ready(app: AppHandle, window: WebviewWindow, state: State<'_, SharedState>) {
    let label = window.label().to_string();
    let mon_index = {
        let Ok(mut map) = state.0.notches.lock() else {
            return;
        };
        let Some(inst) = map.get_mut(&label) else {
            // Frontend lebih cepat dari reconcile_notch_windows (jalur background):
            // jangan buang sinyal ready, coba lagi sampai instance terdaftar.
            let app_r = app.clone();
            let label_r = label.clone();
            std::thread::spawn(move || {
                for _ in 0..50 {
                    std::thread::sleep(Duration::from_millis(100));
                    let st = app_r.state::<SharedState>();
                    let exists =
                        st.0.notches
                            .lock()
                            .map(|m| m.contains_key(&label_r))
                            .unwrap_or(false);
                    if exists {
                        if let Some(w) = app_r.get_webview_window(&label_r) {
                            notch_ready(app_r.clone(), w, st);
                        }
                        break;
                    }
                }
            });
            return;
        };
        if inst.ready_called {
            return;
        }
        inst.ready_called = true;
        inst.monitor_index
    };

    let app_c = app.clone();
    let st_c = state.inner().clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(NOTCH_REVEAL_DELAY_MS));

        // Tahap 1: Posisikan & tampilkan Notch di monitor target (cek masih aktif di state)
        let app_m = app_c.clone();
        let st_m = st_c.clone();
        let label_m = label.clone();
        let _ = app_c.run_on_main_thread(move || {
            let still_active = st_m
                .0
                .notches
                .lock()
                .map(|m| m.contains_key(&label_m))
                .unwrap_or(false);
            if !still_active {
                return;
            }
            let monitors = enumerate_monitors();
            let mon_opt = monitors
                .iter()
                .find(|m| m.index == mon_index)
                .or_else(|| monitors.first());
            if let (Some(mon), Some(win)) = (mon_opt, app_m.get_webview_window(&label_m)) {
                let align = st_m
                    .0
                    .config
                    .lock()
                    .map(|c| c.notch_position.clone())
                    .unwrap_or_else(|_| "center".to_string());
                #[cfg(windows)]
                if let Some(hwnd) = get_hwnd(&win) {
                    position_notch_on_monitor(hwnd, mon, &align);
                }
                let _ = app_m.emit_to(&label_m, "notch-revealed", ());
            }
        });

        // Tahap 2: Setelah WM_DPICHANGED monitor target selesai, re-center ulang,
        // pastikan click-through aktif, simpan DPI asli, lalu aktifkan polling.
        std::thread::sleep(Duration::from_millis(80));
        let app_m2 = app_c.clone();
        let st_m2 = st_c.clone();
        let label_m2 = label.clone();
        let _ = app_c.run_on_main_thread(move || {
            let still_active = st_m2
                .0
                .notches
                .lock()
                .map(|m| m.contains_key(&label_m2))
                .unwrap_or(false);
            if !still_active {
                return;
            }
            let mut scale_opt: Option<f64> = None;
            let monitors = enumerate_monitors();
            let mon_opt = monitors
                .iter()
                .find(|m| m.index == mon_index)
                .or_else(|| monitors.first());
            if let Some(win) = app_m2.get_webview_window(&label_m2) {
                let align = st_m2
                    .0
                    .config
                    .lock()
                    .map(|c| c.notch_position.clone())
                    .unwrap_or_else(|_| "center".to_string());
                #[cfg(windows)]
                if let Some(hwnd) = get_hwnd(&win) {
                    if let Some(mon) = mon_opt {
                        position_notch_on_monitor(hwnd, mon, &align);
                    }
                    scale_opt = Some(get_window_dpi_scale(hwnd));
                    set_hwnd_click_through(hwnd, true);
                }
                #[cfg(not(windows))]
                let _ = (win, mon_opt);
            }
            if let Ok(mut map) = st_m2.0.notches.lock() {
                if let Some(inst) = map.get_mut(&label_m2) {
                    if let Some(sc) = scale_opt {
                        inst.fallback_dpi = sc;
                    }
                    inst.positioned = true;
                }
            }
        });
    });
}

#[tauri::command]
fn update_notch_hitbox(
    window: WebviewWindow,
    state: State<'_, SharedState>,
    width: i32,
    height: i32,
    resting_width: i32,
    hold_ms: Option<u64>,
) {
    let label = window.label();
    if let Ok(mut map) = state.0.notches.lock() {
        if let Some(inst) = map.get_mut(label) {
            inst.hitbox.active_width = width;
            inst.hitbox.active_height = height;
            inst.hitbox.resting_width = resting_width;
            if let Some(ms) = hold_ms {
                if ms > 0 {
                    let until = std::time::Instant::now() + Duration::from_millis(ms.min(5000));
                    inst.hitbox.hold_until =
                        Some(inst.hitbox.hold_until.map_or(until, |c| c.max(until)));
                }
            }
        }
    }
}

#[tauri::command]
fn hold_notch_open(window: WebviewWindow, state: State<'_, SharedState>, ms: Option<u64>) {
    let label = window.label();
    let hold = ms.unwrap_or(1000).clamp(200, 5000);
    let until = std::time::Instant::now() + Duration::from_millis(hold);
    if let Ok(mut map) = state.0.notches.lock() {
        if let Some(inst) = map.get_mut(label) {
            inst.hitbox.hold_until = Some(inst.hitbox.hold_until.map_or(until, |c| c.max(until)));
        }
    }
}

#[tauri::command]
fn set_notch_text_input(
    app: AppHandle,
    window: WebviewWindow,
    active: bool,
    pin_open: Option<bool>,
) {
    set_text_input_for_window(
        &app,
        window.label().to_string(),
        active,
        pin_open.unwrap_or(true),
    );
}

#[tauri::command]
fn sync_widget_data(
    app: AppHandle,
    state: State<'_, SharedState>,
    todos: Vec<TodoItem>,
    water_current_ml: u32,
    last_water_date: String,
    shelf: Vec<ShelfItem>,
) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.todos = todos;
        cfg.water_current_ml = water_current_ml;
        cfg.last_water_date = last_water_date;
        cfg.shelf = shelf;
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn set_pomo_durations(
    app: AppHandle,
    state: State<'_, SharedState>,
    focus_min: Option<u32>,
    break_min: Option<u32>,
) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        if let Some(f) = focus_min {
            cfg.pomo_minutes = f.clamp(1, 180);
        }
        if let Some(b) = break_min {
            cfg.pomo_break_minutes = b.clamp(1, 60);
        }
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn reset_pomo_timer(app: AppHandle, state: State<'_, SharedState>, restore_defaults: Option<bool>) {
    if restore_defaults.unwrap_or(false) {
        let snapshot = {
            let mut cfg = state.0.config.lock().unwrap();
            cfg.pomo_minutes = 25;
            cfg.pomo_break_minutes = 5;
            save_config_to_disk(&cfg);
            cfg.clone()
        };
        let _ = app.emit("config-updated", snapshot);
    }
    let _ = app.emit("pomo-reset", ());
}

#[tauri::command]
fn set_lyrics_pinned(app: AppHandle, state: State<'_, SharedState>, pinned: bool) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.lyrics_pinned_open = pinned;
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn set_calendar_data(app: AppHandle, state: State<'_, SharedState>, json: String) {
    {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.calendar_json = json.clone();
        save_config_to_disk(&cfg);
    }
    let _ = app.emit("calendar-updated", json);
}

// === MEDIA & VOLUME COMMANDS ===

#[tauri::command]
fn get_current_media(state: State<'_, SharedState>) -> MediaPayload {
    state.0.last_media.lock().unwrap().clone()
}

#[tauri::command]
fn media_action(action: String) {
    media::perform_media_action(&action);
}

#[tauri::command]
fn media_seek(app: AppHandle, position_sec: f64) {
    media::perform_media_seek(position_sec);
    let _ = app.emit("media-seek-sync", position_sec);
}

#[tauri::command]
fn get_system_volume() -> VolumeResponse {
    #[cfg(windows)]
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        if let Ok(en) =
            CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL)
        {
            if let Ok(dev) = en.GetDefaultAudioEndpoint(eRender, eConsole) {
                if let Ok(vol) = dev.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                    let v = vol.GetMasterVolumeLevelScalar().unwrap_or(0.5);
                    let m = vol.GetMute().map(|b| b.as_bool()).unwrap_or(false);
                    return VolumeResponse {
                        volume: (v * 100.0).round() as u32,
                        muted: m,
                    };
                }
            }
        }
    }
    VolumeResponse {
        volume: 50,
        muted: false,
    }
}

#[tauri::command]
fn set_system_volume(volume: Option<u32>, mute: Option<bool>) -> VolumeResponse {
    #[cfg(windows)]
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        if let Ok(en) =
            CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL)
        {
            if let Ok(dev) = en.GetDefaultAudioEndpoint(eRender, eConsole) {
                if let Ok(vol) = dev.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                    if let Some(v) = volume {
                        let clamped = (v.min(100) as f32) / 100.0;
                        let _ = vol.SetMasterVolumeLevelScalar(clamped, std::ptr::null());
                    }
                    if let Some(m) = mute {
                        let _ = vol.SetMute(m, std::ptr::null());
                    }
                    let cur_v = vol.GetMasterVolumeLevelScalar().unwrap_or(0.5);
                    let cur_m = vol.GetMute().map(|b| b.as_bool()).unwrap_or(false);
                    return VolumeResponse {
                        volume: (cur_v * 100.0).round() as u32,
                        muted: cur_m,
                    };
                }
            }
        }
    }
    #[cfg(not(windows))]
    let _ = (volume, mute);
    VolumeResponse {
        volume: 50,
        muted: false,
    }
}

// === LYRICS HTTP & MULTI-MONITOR SHARED SYNC COMMANDS ===

#[tauri::command]
async fn lyrics_http_get(url: String) -> HttpResponse {
    if !is_public_https_url(&url) {
        return HttpResponse {
            status: 0,
            body: String::new(),
        };
    }
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(windows)]
        unsafe {
            const INTERNET_OPEN_TYPE_PRECONFIG: u32 = 0;
            const INTERNET_FLAG_RELOAD: u32 = 0x8000_0000;
            const INTERNET_FLAG_NO_CACHE_WRITE: u32 = 0x0400_0000;
            const INTERNET_FLAG_SECURE: u32 = 0x0080_0000;
            const HTTP_QUERY_STATUS_CODE: u32 = 19;
            const HTTP_QUERY_FLAG_NUMBER: u32 = 0x2000_0000;

            let agent = wide("Notchiey/2.1 (Windows)");
            let h_net = InternetOpenW(
                agent.as_ptr(),
                INTERNET_OPEN_TYPE_PRECONFIG,
                std::ptr::null(),
                std::ptr::null(),
                0,
            );
            if h_net == 0 {
                return HttpResponse {
                    status: 0,
                    body: String::new(),
                };
            }

            // Timeout supaya thread tidak menggantung kalau server lambat/mati
            let t_connect: u32 = 8000;
            let t_io: u32 = 10000;
            let _ = InternetSetOptionW(
                h_net,
                2,
                &t_connect as *const u32 as *const std::ffi::c_void,
                4,
            );
            let _ = InternetSetOptionW(h_net, 5, &t_io as *const u32 as *const std::ffi::c_void, 4);
            let _ = InternetSetOptionW(h_net, 6, &t_io as *const u32 as *const std::ffi::c_void, 4);

            let url_w = wide(&url);
            let hdr_w = wide("Accept: application/json\r\n");
            let mut flags = INTERNET_FLAG_RELOAD | INTERNET_FLAG_NO_CACHE_WRITE;
            if url.starts_with("https://") {
                flags |= INTERNET_FLAG_SECURE;
            }
            let h_url = InternetOpenUrlW(
                h_net,
                url_w.as_ptr(),
                hdr_w.as_ptr(),
                (hdr_w.len().saturating_sub(1)) as u32,
                flags,
                0,
            );
            if h_url == 0 {
                let _ = InternetCloseHandle(h_net);
                return HttpResponse {
                    status: 0,
                    body: String::new(),
                };
            }

            let mut status: u32 = 0;
            let mut status_len: u32 = std::mem::size_of::<u32>() as u32;
            let _ = HttpQueryInfoW(
                h_url,
                HTTP_QUERY_STATUS_CODE | HTTP_QUERY_FLAG_NUMBER,
                &mut status as *mut _ as *mut std::ffi::c_void,
                &mut status_len,
                std::ptr::null_mut(),
            );

            let mut data = Vec::new();
            let mut buf = [0u8; 8192];
            loop {
                let mut read: u32 = 0;
                if InternetReadFile(h_url, buf.as_mut_ptr(), buf.len() as u32, &mut read) == 0
                    || read == 0
                {
                    break;
                }
                data.extend_from_slice(&buf[..read as usize]);
                if data.len() > 2_000_000 {
                    break;
                }
            }

            let _ = InternetCloseHandle(h_url);
            let _ = InternetCloseHandle(h_net);

            HttpResponse {
                status,
                body: String::from_utf8_lossy(&data).to_string(),
            }
        }
        #[cfg(not(windows))]
        {
            let _ = url;
            HttpResponse {
                status: 0,
                body: String::new(),
            }
        }
    })
    .await
    .unwrap_or(HttpResponse {
        status: 0,
        body: String::new(),
    })
}

/// Hanya https ke host publik. Menolak localhost / IP privat / link-local supaya
/// webview (CSP null) tidak bisa dipakai memindai jaringan lokal.
fn is_public_https_url(url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://") else {
        return false;
    };
    let authority = rest.split(&['/', '?', '#'][..]).next().unwrap_or("");
    let authority = authority.rsplit('@').next().unwrap_or("");
    if authority.starts_with('[') {
        return false;
    }
    let host = authority
        .split(':')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    if host.is_empty()
        || host == "localhost"
        || host.ends_with(".local")
        || host.ends_with(".internal")
    {
        return false;
    }
    if let Ok(ip) = host.parse::<std::net::Ipv4Addr>() {
        let o = ip.octets();
        let private = o[0] == 0
            || o[0] == 10
            || o[0] == 127
            || (o[0] == 169 && o[1] == 254)
            || (o[0] == 172 && (16..=31).contains(&o[1]))
            || (o[0] == 192 && o[1] == 168);
        return !private;
    }
    true
}

#[tauri::command]
async fn lyrics_http_post(url: String, body: String) -> HttpResponse {
    match lyrics_http::http_post(url, body).await {
        Ok(r) => HttpResponse {
            status: r.status as u32,
            body: r.body,
        },
        Err(_) => HttpResponse {
            status: 0,
            body: String::new(),
        },
    }
}

#[tauri::command]
fn get_shared_lyrics(state: State<'_, SharedState>) -> LyricsSyncState {
    state.0.lyrics.lock().unwrap().clone()
}

#[tauri::command]
fn claim_lyrics_fetch(state: State<'_, SharedState>, track_key: String) -> String {
    let Ok(mut lyr) = state.0.lyrics.lock() else {
        return "fetch".to_string();
    };
    if lyr.track_key == track_key {
        if lyr.payload.is_some() {
            return "cached".to_string();
        }
        if lyr.fetching {
            return "wait".to_string();
        }
    }
    lyr.track_key = track_key;
    lyr.fetching = true;
    lyr.payload = None;
    "fetch".to_string()
}

#[tauri::command]
fn publish_lyrics_data(
    app: AppHandle,
    state: State<'_, SharedState>,
    track_key: String,
    payload: Option<serde_json::Value>,
    done: bool,
) {
    let (emit_val, emit_empty) = {
        let Ok(mut lyr) = state.0.lyrics.lock() else {
            return;
        };
        if lyr.track_key != track_key {
            return;
        }
        if done {
            lyr.fetching = false;
        }
        if let Some(p) = payload {
            lyr.payload = Some(p.clone());
            (Some(p), false)
        } else {
            (None, done && lyr.payload.is_none())
        }
    };
    if let Some(p) = emit_val {
        let _ = app.emit("lyrics-data-sync", p);
    } else if emit_empty {
        let _ = app.emit(
            "lyrics-data-sync",
            serde_json::json!({ "track_key": track_key, "empty": true }),
        );
    }
}

#[tauri::command]
fn sync_lyrics_ui(
    app: AppHandle,
    state: State<'_, SharedState>,
    is_open: Option<bool>,
    offset_sec: Option<f64>,
) {
    let snapshot = {
        let Ok(mut lyr) = state.0.lyrics.lock() else {
            return;
        };
        if let Some(open) = is_open {
            lyr.is_open = open;
        }
        if let Some(off) = offset_sec {
            lyr.offset_sec = off;
        }
        serde_json::json!({
            "is_open": lyr.is_open,
            "offset_sec": lyr.offset_sec,
        })
    };
    let _ = app.emit("lyrics-ui-sync", snapshot);
}

// === FILE SHELF COMMANDS ===

#[tauri::command]
fn prepare_shelf_files(paths: Vec<String>) -> Vec<ShelfItem> {
    paths
        .iter()
        .filter_map(|p| shelf::enrich_shelf_item(p))
        .collect()
}

#[tauri::command]
async fn pick_shelf_files() -> Vec<ShelfItem> {
    shelf::pick_files_async().await
}

#[tauri::command]
fn paste_clipboard_to_shelf() -> Vec<ShelfItem> {
    shelf::read_clipboard_to_shelf_paths()
        .iter()
        .filter_map(|p| shelf::enrich_shelf_item(p))
        .collect()
}

#[tauri::command]
fn save_clipboard_to_shelf(
    image_b64: Option<String>,
    text_content: Option<String>,
) -> Option<ShelfItem> {
    shelf::save_clipboard(image_b64, text_content)
}

#[tauri::command]
fn open_shelf_file(path: String) {
    shelf::open_file(&path);
}

#[tauri::command]
fn reveal_shelf_file(path: String) {
    shelf::reveal_file(&path);
}

#[tauri::command]
async fn start_file_drag(app: AppHandle, window: WebviewWindow, paths: Vec<String>) -> bool {
    shelf::start_drag_out_async(app, window.label().to_string(), paths).await
}

// === NOTIFICATION CENTER COMMANDS ===

#[tauri::command]
fn get_notifications(state: State<'_, SharedState>) -> notifications::NotificationsSyncPayload {
    let hub = state.0.notifications.lock().unwrap();
    hub.snapshot(None)
}

#[tauri::command]
fn push_notification(
    app: AppHandle,
    state: State<'_, SharedState>,
    title: String,
    source: String,
    body: String,
    category: Option<String>,
    icon: Option<String>,
    accent: Option<String>,
    dedupe_key: Option<String>,
) -> Option<notifications::NotificationItem> {
    let enabled = state
        .0
        .runtime
        .lock()
        .map(|rt| rt.enable_notifications)
        .unwrap_or(true);
    if !enabled {
        return None;
    }

    let (item, snapshot) = {
        let Ok(mut hub) = state.0.notifications.lock() else {
            return None;
        };
        let it = hub.push(
            title,
            source,
            body,
            category.unwrap_or_else(|| "apps".to_string()),
            icon.unwrap_or_else(|| "bell".to_string()),
            accent.unwrap_or_else(|| "ok".to_string()),
            dedupe_key.as_deref(),
        );
        let snap = hub.snapshot(Some(it.clone()));
        (it, snap)
    };
    let _ = app.emit("notifications-sync", snapshot);
    Some(item)
}

#[tauri::command]
fn sync_windows_notifications(
    app: AppHandle,
    state: State<'_, SharedState>,
) -> notifications::NotificationsSyncPayload {
    notifications::sync_from_windows_once(&app, state.inner(), false)
}

#[tauri::command]
fn dismiss_notification(app: AppHandle, state: State<'_, SharedState>, id: u64) {
    let (snap, win_id) = {
        let Ok(mut hub) = state.0.notifications.lock() else {
            return;
        };
        let Some(wid) = hub.dismiss(id) else {
            return;
        };
        (hub.snapshot(None), wid)
    };
    let _ = app.emit("notifications-sync", snap);
    if win_id > 0 {
        std::thread::spawn(move || notifications::remove_windows_notification(win_id));
    }
}

#[tauri::command]
fn clear_notifications(app: AppHandle, state: State<'_, SharedState>, category: Option<String>) {
    let (snap, removed_wids) = {
        let Ok(mut hub) = state.0.notifications.lock() else {
            return;
        };
        let wids = hub.clear(category.as_deref());
        if wids.is_empty() {
            return;
        }
        (hub.snapshot(None), wids)
    };
    let _ = app.emit("notifications-sync", snap);
    let real_wids: Vec<u32> = removed_wids.into_iter().filter(|&w| w > 0).collect();
    if !real_wids.is_empty() {
        std::thread::spawn(move || {
            for wid in real_wids {
                notifications::remove_windows_notification(wid);
            }
        });
    }
}

#[tauri::command]
fn mark_notifications_read(app: AppHandle, state: State<'_, SharedState>) {
    let snap = {
        let Ok(mut hub) = state.0.notifications.lock() else {
            return;
        };
        if !hub.mark_all_read() {
            return;
        }
        hub.snapshot(None)
    };
    let _ = app.emit("notifications-sync", snap);
}

// === SYSTEM STATS COMMAND ===

#[tauri::command]
fn get_system_stats(state: State<'_, SharedState>) -> system_stats::SystemStatsPayload {
    state.0.system_stats.lock().unwrap().latest.clone()
}

// === SHORTCUTS & QUICK TOGGLE COMMANDS ===

#[tauri::command]
fn run_shortcut(app: AppHandle, state: State<'_, SharedState>, kind: String, target: String) {
    shortcuts::execute_shortcut(&app, state.inner(), &kind, &target);
}

#[tauri::command]
fn save_shortcuts(app: AppHandle, state: State<'_, SharedState>, shortcuts: Vec<ShortcutItem>) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.shortcuts = shortcuts;
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn reset_shortcuts(app: AppHandle, state: State<'_, SharedState>) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.shortcuts = shortcuts::default_shortcuts();
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn set_shortcuts_pinned(app: AppHandle, window: WebviewWindow, pinned: bool) {
    set_pinned_for_window(&app, window.label().to_string(), pinned);
}

#[tauri::command]
fn toggle_alerts_setting(app: AppHandle, state: State<'_, SharedState>, enabled: bool) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.enable_peeks = enabled;
        cfg.notif_peek_toast = enabled;
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    state.sync_runtime(&snapshot);
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn toggle_autohide_setting(app: AppHandle, state: State<'_, SharedState>, enabled: bool) {
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        cfg.hide_on_fullscreen = enabled;
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    state.sync_runtime(&snapshot);
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn copy_text_to_clipboard(text: String) -> bool {
    #[cfg(windows)]
    {
        #[link(name = "user32")]
        extern "system" {
            fn OpenClipboard(h_wnd_new_owner: isize) -> i32;
            fn EmptyClipboard() -> i32;
            fn SetClipboardData(u_format: u32, h_mem: isize) -> isize;
            fn CloseClipboard() -> i32;
        }
        #[link(name = "kernel32")]
        extern "system" {
            fn GlobalAlloc(u_flags: u32, dw_bytes: usize) -> isize;
            fn GlobalLock(h_mem: isize) -> *const u8;
            fn GlobalUnlock(h_mem: isize) -> i32;
            fn GlobalFree(h_mem: isize) -> isize;
        }
        const CF_UNICODETEXT: u32 = 13;
        const GMEM_MOVEABLE: u32 = 0x0002;
        let utf16: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
        let byte_len = utf16.len() * std::mem::size_of::<u16>();
        unsafe {
            let mut opened = false;
            for _ in 0..8 {
                if OpenClipboard(0) != 0 {
                    opened = true;
                    break;
                }
                std::thread::sleep(Duration::from_millis(10));
            }
            if !opened {
                return false;
            }
            let _ = EmptyClipboard();
            let h_mem = GlobalAlloc(GMEM_MOVEABLE, byte_len);
            if h_mem == 0 {
                let _ = CloseClipboard();
                return false;
            }
            let ptr = GlobalLock(h_mem) as *mut u16;
            if ptr.is_null() {
                let _ = GlobalFree(h_mem);
                let _ = CloseClipboard();
                return false;
            }
            std::ptr::copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
            let _ = GlobalUnlock(h_mem);
            let res = SetClipboardData(CF_UNICODETEXT, h_mem);
            let _ = CloseClipboard();
            if res == 0 {
                let _ = GlobalFree(h_mem);
                return false;
            }
            return true;
        }
    }
    #[cfg(not(windows))]
    {
        let _ = text;
        false
    }
}

#[tauri::command]
fn get_notch_hidden() -> bool {
    NOTCH_USER_HIDDEN.load(Ordering::SeqCst)
}

#[tauri::command]
fn set_notch_hidden(app: AppHandle, state: State<'_, SharedState>, hidden: bool) {
    NOTCH_USER_HIDDEN.store(hidden, Ordering::SeqCst);
    if hidden {
        PINNED_NOTCH_HWND.store(0, Ordering::SeqCst);
    }

    let app_m = app.clone();
    let st_m = state.inner().clone();
    let _ = app.run_on_main_thread(move || {
        let lang = st_m
            .0
            .config
            .lock()
            .map(|c| c.language.clone())
            .unwrap_or_else(|_| "auto".to_string());
        apply_tray_language(&app_m, &lang);

        if let Ok(notches) = st_m.0.notches.lock() {
            for inst in notches.values() {
                #[cfg(windows)]
                if let Some(w) = app_m.get_webview_window(&inst.label) {
                    if let Some(hwnd) = get_hwnd(&w) {
                        use windows::Win32::UI::WindowsAndMessaging::{
                            ShowWindow, SW_SHOWNOACTIVATE,
                        };
                        if hidden {
                            set_hwnd_click_through(hwnd, true);
                            let _ = app_m.emit_to(&inst.label, "notch-hover", false);
                            let _ = app_m.emit_to(&inst.label, "notch-min-hover", false);
                        } else {
                            let _ = app_m.emit_to(&inst.label, "notch-min-hover", false);
                            unsafe {
                                let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
                            }
                        }
                    }
                }
            }
        }
    });

    let _ = app.emit("notch-hidden-changed", hidden);
}

#[tauri::command]
fn set_home_show_line(app: AppHandle, state: State<'_, SharedState>, show: bool) {
    if UNINSTALLING.load(Ordering::SeqCst) {
        return;
    }
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        if cfg.home_show_line == show {
            return;
        }
        cfg.home_show_line = show;
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    state.sync_runtime(&snapshot);
    let _ = app.emit("config-updated", snapshot);
}

#[tauri::command]
fn set_notch_position(app: AppHandle, state: State<'_, SharedState>, position: String) {
    if UNINSTALLING.load(Ordering::SeqCst) {
        return;
    }
    let clean = match position.as_str() {
        "left" => "left",
        "right" => "right",
        _ => "center",
    }
    .to_string();
    let snapshot = {
        let mut cfg = state.0.config.lock().unwrap();
        if cfg.notch_position == clean {
            return;
        }
        cfg.notch_position = clean;
        cfg.clone()
    };
    state.sync_runtime(&snapshot);
    reposition_all_notches(&app, state.inner());
    std::thread::spawn(move || {
        save_config_to_disk(&snapshot);
    });
}

#[tauri::command]
fn quit_notch_app(app: AppHandle) {
    #[cfg(windows)]
    restore_all_notch_wndprocs();
    for (_, win) in app.webview_windows() {
        let _ = win.destroy();
    }
    let app_c = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(120));
        app_c.exit(0);
    });
}

#[tauri::command]
fn get_recent_apps() -> Vec<recent_apps::RecentAppItem> {
    recent_apps::get_recent_apps()
}

#[tauri::command]
fn open_recent_app(
    app: AppHandle,
    exe_path: String,
) -> Result<Vec<recent_apps::RecentAppItem>, String> {
    let snap = recent_apps::open_recent_app(&exe_path)?;
    let _ = app.emit("recent-apps-sync", snap.clone());
    Ok(snap)
}

#[tauri::command]
fn open_control_center_tab(app: AppHandle, state: State<'_, SharedState>, tab: Option<String>) {
    show_control_center_safe(&app, state.inner());
    if let Some(tab_id) = tab {
        let app_c = app.clone();
        std::thread::spawn(move || {
            for wait_ms in [220u64, 520u64] {
                std::thread::sleep(Duration::from_millis(wait_ms));
                let _ = app_c.emit("control-focus-tab", tab_id.clone());
            }
        });
    }
}

// === STARTUP HARDENING (autostart saat login Windows) ===

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn CreateEventW(
        lp_event_attributes: *const std::ffi::c_void,
        b_manual_reset: i32,
        b_initial_state: i32,
        lp_name: *const u16,
    ) -> isize;
    fn SetEvent(h_event: isize) -> i32;
    fn ResetEvent(h_event: isize) -> i32;
    fn WaitForSingleObject(h_handle: isize, dw_milliseconds: u32) -> u32;
}

#[cfg(windows)]
#[link(name = "user32")]
extern "system" {
    fn AllowSetForegroundWindow(dw_process_id: u32) -> i32;
    fn FindWindowW(lp_class_name: *const u16, lp_window_name: *const u16) -> isize;
}

/// panic=abort membunuh proses tanpa jejak; hook ini menulis alasannya ke debug.log.
fn install_panic_hook() {
    std::panic::set_hook(Box::new(|info| {
        let loc = info
            .location()
            .map(|l| format!("{}:{}", l.file(), l.line()))
            .unwrap_or_default();
        let msg = if let Some(s) = info.payload().downcast_ref::<&str>() {
            (*s).to_string()
        } else if let Some(s) = info.payload().downcast_ref::<String>() {
            s.clone()
        } else {
            "panic".to_string()
        };
        debug_log(&format!("[panic] {} @ {}", msg, loc));
    }));
}

/// Mutex + event single-instance (dari versi 2.0.x). Instance kedua membangunkan
/// instance pertama untuk membuka Control Center lalu keluar.
#[cfg(windows)]
fn acquire_single_instance() -> isize {
    use windows::{
        core::PCWSTR,
        Win32::{
            Foundation::{CloseHandle, GetLastError, ERROR_ALREADY_EXISTS},
            System::Threading::CreateMutexW,
        },
    };
    const ASFW_ANY: u32 = 0xFFFF_FFFF;
    unsafe {
        let event_name = wide("Local\\NotchieyShowControlEvent");
        let show_event = CreateEventW(std::ptr::null(), 1, 0, event_name.as_ptr());

        let mutex_name = wide("Local\\NotchieySingleInstanceMutex");
        if let Ok(handle) = CreateMutexW(None, true, PCWSTR(mutex_name.as_ptr())) {
            if GetLastError() == ERROR_ALREADY_EXISTS {
                let _ = AllowSetForegroundWindow(ASFW_ANY);
                if show_event != 0 {
                    let _ = SetEvent(show_event);
                }
                let _ = CloseHandle(handle);
                debug_log("[exit] instance kedua terdeteksi, keluar");
                std::process::exit(0);
            }
            // Handle sengaja dibiarkan terbuka selama proses hidup.
            let _ = std::mem::ManuallyDrop::new(handle);
        }
        show_event
    }
}

#[cfg(windows)]
fn spawn_show_control_listener(app: AppHandle, event: isize) {
    if event == 0 {
        return;
    }
    std::thread::spawn(move || loop {
        let r = unsafe { WaitForSingleObject(event, 500) };
        if r == 0 {
            unsafe {
                let _ = ResetEvent(event);
            }
            let st = app.state::<SharedState>();
            show_control_center_safe(&app, st.inner());
        }
    });
}

#[cfg(windows)]
fn shell_ready_now() -> bool {
    let class = wide("Shell_TrayWnd");
    unsafe { FindWindowW(class.as_ptr(), std::ptr::null()) != 0 }
}

#[cfg(windows)]
fn wait_for_shell_ready(timeout_ms: u64) {
    let start = std::time::Instant::now();
    while !shell_ready_now() {
        if start.elapsed().as_millis() as u64 >= timeout_ms {
            break;
        }
        std::thread::sleep(Duration::from_millis(300));
    }
    // Beri Explorer waktu menyiapkan notification area setelah taskbar muncul.
    std::thread::sleep(Duration::from_millis(1000));
}

/// Membuat tray icon. Idempotent, dan TIDAK fatal kalau gagal (Explorer belum siap
/// saat login) -> pemanggil boleh mencoba lagi.
fn make_tray(app: &AppHandle, lang: &str) -> tauri::Result<()> {
    if app.tray_by_id("main-tray").is_some() {
        return Ok(());
    }
    let menu = build_tray_menu(app, lang)?;
    let mut tray_builder = TrayIconBuilder::with_id("main-tray")
        .menu(&menu)
        .tooltip("Notchiey")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle_notch" => {
                let st = app.state::<SharedState>();
                let next = !NOTCH_USER_HIDDEN.load(Ordering::SeqCst);
                set_notch_hidden(app.clone(), st, next);
            }
            "open_ctrl" => {
                let st = app.state::<SharedState>();
                show_control_center_safe(app, st.inner());
            }
            "check_updates" => {
                #[cfg(feature = "self-updater")]
                updater_sys::spawn_tray_update_check(app);
                #[cfg(not(feature = "self-updater"))]
                let _ = app;
            }
            "quit" => {
                quit_notch_app(app.clone());
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                let st = app.state::<SharedState>();
                show_control_center_safe(app, st.inner());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        tray_builder = tray_builder.icon(icon.clone());
    }
    let _ = tray_builder.build(app)?;
    Ok(())
}

/// Coba bikin tray berulang (maks ~60 detik) di main thread sampai berhasil.
fn ensure_tray_with_retry(app: AppHandle, lang: String) {
    std::thread::spawn(move || {
        for attempt in 0..60u32 {
            let (tx, rx) = std::sync::mpsc::channel::<bool>();
            let app_c = app.clone();
            let lang_c = lang.clone();
            let queued = app.run_on_main_thread(move || {
                let ok = make_tray(&app_c, &lang_c).is_ok();
                let _ = tx.send(ok);
            });
            if queued.is_err() {
                break;
            }
            if let Ok(true) = rx.recv_timeout(Duration::from_secs(5)) {
                debug_log(&format!("[tray] siap pada percobaan {}", attempt + 1));
                return;
            }
            std::thread::sleep(Duration::from_secs(1));
        }
        debug_log("[tray] gagal dibuat setelah semua percobaan");
    });
}

fn start_runtime_services(app: AppHandle, state: SharedState) {
    poller::start_poller(app.clone(), state.clone());
    media::spawn_media_poller(app.clone(), state.clone());
    system_stats::spawn_stats_poller(app.clone(), state.clone());
    notifications::spawn_windows_notification_watcher(app.clone(), state.clone());
    #[cfg(feature = "self-updater")]
    if !is_packaged_app() {
        let upd_state = app.state::<updater_sys::SharedUpdaterState>().inner().clone();
        updater_sys::spawn_auto_update_checker(app, state, upd_state);
    }
    #[cfg(not(feature = "self-updater"))]
    let _ = (&app, &state);
}

/// Kalau frontend tidak pernah memanggil notch_ready (JS error / renderer mati),
/// posisikan notch tetap setelah beberapa detik.
fn spawn_notch_ready_watchdog(app: AppHandle, state: SharedState) {
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(8));
        let pending: Vec<String> = state
            .0
            .notches
            .lock()
            .map(|m| {
                m.values()
                    .filter(|n| !n.ready_called)
                    .map(|n| n.label.clone())
                    .collect()
            })
            .unwrap_or_default();
        for label in pending {
            if let Some(w) = app.get_webview_window(&label) {
                debug_log(&format!("[watchdog] notch_ready dipaksa untuk {}", label));
                let st = app.state::<SharedState>();
                notch_ready(app.clone(), w, st);
            }
        }
    });
}

/// Jalur login Windows: tunggu shell & monitor siap, bangun tray (dengan retry),
/// lalu notch, lalu poller. Dijalankan di thread background.
#[cfg(windows)]
fn spawn_deferred_bootstrap(
    app: AppHandle,
    state: SharedState,
    lang: String,
    launched_at_login: bool,
) {
    std::thread::spawn(move || {
        wait_for_shell_ready(45_000);
        if launched_at_login {
            // Give Windows login WebView2/DWM compositor a moment to finish settling before creating overlays
            std::thread::sleep(Duration::from_millis(1200));
        }
        ensure_tray_with_retry(app.clone(), lang);

        for _ in 0..40u32 {
            if !enumerate_monitors().is_empty() {
                reconcile_notch_windows(&app, &state);
                let has_notch = app
                    .webview_windows()
                    .keys()
                    .any(|l| l.starts_with("notch-"));
                if has_notch {
                    break;
                }
            }
            std::thread::sleep(Duration::from_millis(1500));
        }
        spawn_notch_ready_watchdog(app.clone(), state.clone());
        start_runtime_services(app.clone(), state.clone());
        let need_onboard = state
            .0
            .config
            .lock()
            .map(|c| !c.has_completed_onboarding)
            .unwrap_or(false);
        if need_onboard {
            let app_o = app;
            let st_o = state;
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(1450));
                show_control_center_safe(&app_o, &st_o);
            });
        }
    });
}

// === APP ENTRY POINT ===

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    install_panic_hook();

    #[cfg(windows)]
    if let Ok(exe_pb) = std::env::current_exe() {
        if let Some(dir) = exe_pb.parent() {
            let _ = std::env::set_current_dir(dir);
        }
    }

    let launched_at_login = std::env::args().any(|a| a == "--autostart");

    // Jaga MTA COM tetap hidup selama proses (hindari access violation di combase
    // saat thread WinRT pertama selesai dan factory ter-cache).
    #[cfg(windows)]
    let _mta_cookie = unsafe { windows::Win32::System::Com::CoIncrementMTAUsage() };

    #[cfg(windows)]
    let show_ctrl_event: isize = acquire_single_instance();
    #[cfg(not(windows))]
    let show_ctrl_event: isize = 0;

    #[cfg(windows)]
    if std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_err() {
        std::env::set_var(
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
            "--disable-background-networking --disable-component-update --disable-sync --disable-extensions --disable-default-apps --disable-features=Translate,OptimizationHints,MediaRouter --js-flags=--max-old-space-size=128",
        );
    }

    #[cfg(feature = "self-updater")]
    let builder = tauri::Builder::default().plugin(tauri_plugin_updater::Builder::new().build());
    #[cfg(not(feature = "self-updater"))]
    let builder = tauri::Builder::default();
    let run_result = builder
        .setup(move |app| {
            let mut cfg = load_config_from_disk();
            #[cfg(windows)]
            if is_packaged_app() {
                if let Some(enabled) = query_packaged_startup() {
                    cfg.start_with_windows = enabled;
                }
            } else {
                // Keep Windows Run + StartupApproved synced to cfg.start_with_windows on every boot
                apply_autostart(cfg.start_with_windows);
            }
            let lang = cfg.language.clone();
            let shared_state = SharedState::new(cfg);
            let upd_state =
                updater_sys::SharedUpdaterState::new(app.package_info().version.to_string());
            app.manage(shared_state.clone());
            app.manage(upd_state);

            #[cfg(windows)]
            spawn_show_control_listener(app.handle().clone(), show_ctrl_event);
            #[cfg(not(windows))]
            let _ = show_ctrl_event;

            let handle = app.handle().clone();

            // Defer tray/webview creation when launched at Windows login or before Explorer/monitors are ready
            #[cfg(windows)]
            let defer = launched_at_login || !shell_ready_now() || enumerate_monitors().is_empty();
            #[cfg(not(windows))]
            let defer = false;

            if defer {
                #[cfg(windows)]
                spawn_deferred_bootstrap(handle, shared_state.clone(), lang, launched_at_login);
            } else {
                if make_tray(&handle, &lang).is_err() {
                    ensure_tray_with_retry(handle.clone(), lang.clone());
                }
                reconcile_notch_windows(&handle, &shared_state);
                spawn_notch_ready_watchdog(handle.clone(), shared_state.clone());
                start_runtime_services(handle.clone(), shared_state.clone());
                let need_onboard = shared_state
                    .0
                    .config
                    .lock()
                    .map(|c| !c.has_completed_onboarding)
                    .unwrap_or(false);
                if need_onboard {
                    let app_o = handle;
                    let st_o = shared_state;
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(1450));
                        show_control_center_safe(&app_o, &st_o);
                    });
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            let label = window.label().to_string();

            if label == "control" {
                if let WindowEvent::Destroyed = event {
                    CONTROL_HWND.store(0, Ordering::SeqCst);
                }
                return;
            }

            if !label.starts_with("notch-") {
                return;
            }
            if let WindowEvent::DragDrop(drag_ev) = event {
                let app = window.app_handle();
                let state = app.state::<SharedState>();
                match drag_ev {
                    DragDropEvent::Enter { .. } => {
                        if let Ok(mut d) = state.0.shelf_drag_label.lock() {
                            *d = Some(label.clone());
                        }
                        if let Ok(mut map) = state.0.notches.lock() {
                            if let Some(inst) = map.get_mut(&label) {
                                inst.hitbox.active_width = inst.hitbox.active_width.max(420);
                                inst.hitbox.active_height = inst.hitbox.active_height.max(140);
                            }
                        }
                        let _ = app.emit_to(&label, "shelf-drag-enter", ());
                    }
                    DragDropEvent::Over { .. } => {
                        if let Ok(mut d) = state.0.shelf_drag_label.lock() {
                            *d = Some(label.clone());
                        }
                        if let Ok(mut map) = state.0.notches.lock() {
                            if let Some(inst) = map.get_mut(&label) {
                                inst.hitbox.active_width = inst.hitbox.active_width.max(420);
                                inst.hitbox.active_height = inst.hitbox.active_height.max(140);
                            }
                        }
                    }
                    DragDropEvent::Drop { paths, .. } => {
                        if let Ok(mut d) = state.0.shelf_drag_label.lock() {
                            *d = None;
                        }
                        let str_paths: Vec<String> = paths
                            .iter()
                            .map(|p| p.to_string_lossy().to_string())
                            .collect();
                        if let Ok(mut map) = state.0.notches.lock() {
                            if let Some(inst) = map.get_mut(&label) {
                                inst.hitbox.hold_until = Some(
                                    std::time::Instant::now()
                                        + std::time::Duration::from_millis(1000),
                                );
                            }
                        }
                        let _ = app.emit_to(&label, "shelf-drag-drop", str_paths);
                    }
                    DragDropEvent::Leave => {
                        if let Ok(mut d) = state.0.shelf_drag_label.lock() {
                            if d.as_deref() == Some(label.as_str()) {
                                *d = None;
                            }
                        }
                        let _ = app.emit_to(&label, "shelf-drag-leave", ());
                    }
                    _ => {}
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            preview_glass_live,
            save_full_config,
            close_control_center,
            get_monitors,
            get_app_version,
            get_app_logo,
            get_install_channel,
            open_external_url,
            open_config_folder,
            launch_update_and_exit,
            get_uninstall_info,
            uninstall_cleanup_startup,
            uninstall_cleanup_data,
            uninstall_execute_removal,
            trigger_update_window,
            notch_ready,
            update_notch_hitbox,
            hold_notch_open,
            set_notch_text_input,
            sync_widget_data,
            set_lyrics_pinned,
            set_pomo_durations,
            reset_pomo_timer,
            set_calendar_data,
            get_current_media,
            media_action,
            media_seek,
            get_system_volume,
            set_system_volume,
            lyrics_http_get,
            lyrics_http_post,
            get_shared_lyrics,
            claim_lyrics_fetch,
            publish_lyrics_data,
            sync_lyrics_ui,
            prepare_shelf_files,
            pick_shelf_files,
            paste_clipboard_to_shelf,
            save_clipboard_to_shelf,
            open_shelf_file,
            reveal_shelf_file,
            start_file_drag,
            get_notifications,
            sync_windows_notifications,
            push_notification,
            dismiss_notification,
            clear_notifications,
            mark_notifications_read,
            get_system_stats,
            run_shortcut,
            save_shortcuts,
            reset_shortcuts,
            set_shortcuts_pinned,
            toggle_alerts_setting,
            toggle_autohide_setting,
            get_notch_hidden,
            set_notch_hidden,
            set_home_show_line,
            set_notch_position,
            quit_notch_app,
            get_recent_apps,
            open_recent_app,
            copy_text_to_clipboard,
            open_control_center_tab,
            updater_sys::get_update_status,
            updater_sys::check_app_update,
            updater_sys::install_app_update,
            updater_sys::skip_update_version,
            updater_sys::dismiss_update_popup,
            updater_sys::set_update_popup_open,
        ])
        .run(tauri::generate_context!());

    if let Err(e) = run_result {
        debug_log(&format!("[run] error: {e}"));
    }
}
