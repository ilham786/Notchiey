use crate::config::save_config_to_disk;
#[cfg(feature = "self-updater")]
use crate::config::debug_log;
use crate::state::SharedState;
use serde::Serialize;
#[cfg(feature = "self-updater")]
use std::sync::atomic::AtomicBool;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};
#[cfg(feature = "self-updater")]
use std::time::{Duration, Instant};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};
#[cfg(feature = "self-updater")]
use tauri::Manager;
#[cfg(feature = "self-updater")]
use tauri_plugin_updater::{Update, UpdaterExt};

#[cfg(windows)]
use crate::config::is_packaged_app;
#[cfg(windows)]
use crate::window_manager::UPDATE_POPUP_OPEN;
#[cfg(all(windows, feature = "self-updater"))]
use crate::window_manager::{restore_all_notch_wndprocs, show_control_center_safe};

#[cfg(all(windows, feature = "self-updater"))]
#[link(name = "kernel32")]
extern "system" {
    fn GetTickCount64() -> u64;
}

#[cfg(feature = "self-updater")]
const AUTO_CHECK_INTERVAL_SECS: u64 = 24 * 3600;
#[cfg(feature = "self-updater")]
const BOOT_QUIET_UPTIME_MS: u64 = 10 * 60 * 1000;
#[cfg(feature = "self-updater")]
const POST_LAUNCH_SETTLE_SECS: u64 = 120;

#[derive(Clone, Serialize, Debug)]
pub struct UpdateStatusPayload {
    pub status: String, // "idle" | "checking" | "available" | "up_to_date" | "downloading" | "installing" | "error"
    pub current_version: String,
    pub latest_version: String,
    pub release_notes: String,
    pub release_date: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub progress_pct: u8,
    pub is_msix: bool,
    pub error: String,
    pub last_checked_ts: u64,
}

impl UpdateStatusPayload {
    fn new(current_version: String, is_msix: bool) -> Self {
        Self {
            status: "idle".to_string(),
            current_version,
            latest_version: String::new(),
            release_notes: String::new(),
            release_date: String::new(),
            downloaded_bytes: 0,
            total_bytes: 0,
            progress_pct: 0,
            is_msix,
            error: String::new(),
            last_checked_ts: 0,
        }
    }
}

pub struct UpdaterInner {
    pub status: Mutex<UpdateStatusPayload>,
    #[cfg(feature = "self-updater")]
    pub pending_update: Mutex<Option<Update>>,
    #[cfg(feature = "self-updater")]
    pub busy: AtomicBool,
}

#[derive(Clone)]
pub struct SharedUpdaterState(pub Arc<UpdaterInner>);

impl SharedUpdaterState {
    pub fn new(current_version: String) -> Self {
        #[cfg(windows)]
        let packaged = is_packaged_app() || cfg!(feature = "store");
        #[cfg(not(windows))]
        let packaged = cfg!(feature = "store");

        Self(Arc::new(UpdaterInner {
            status: Mutex::new(UpdateStatusPayload::new(current_version, packaged)),
            #[cfg(feature = "self-updater")]
            pending_update: Mutex::new(None),
            #[cfg(feature = "self-updater")]
            busy: AtomicBool::new(false),
        }))
    }
}

fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn emit_status(app: &AppHandle, payload: &UpdateStatusPayload) {
    let _ = app.emit("update-status-changed", payload);
}

#[cfg(feature = "self-updater")]
fn friendly_update_error(raw: &str) -> String {
    let lower = raw.to_ascii_lowercase();
    if lower.contains("timeout")
        || lower.contains("connect")
        || lower.contains("dns")
        || lower.contains("resolve")
        || lower.contains("network")
    {
        return "Unable to reach GitHub release feed. Check your internet connection.".to_string();
    }
    if lower.contains("signature") || lower.contains("pubkey") || lower.contains("verify") {
        return "Update signature check failed. Download was safely blocked.".to_string();
    }
    if lower.contains("404") || lower.contains("not found") || lower.contains("latest.json") {
        return "No signed update manifest is published for this release yet.".to_string();
    }
    raw.chars().take(160).collect()
}

#[cfg(feature = "self-updater")]
fn build_updater_instance(
    app: &AppHandle,
    force_ipv4: bool,
    total_timeout_secs: u64,
) -> Result<tauri_plugin_updater::Updater, String> {
    app.updater_builder()
        .timeout(Duration::from_secs(total_timeout_secs))
        .configure_client(move |mut cb| {
            cb = cb
                .connect_timeout(Duration::from_secs(12))
                .read_timeout(Duration::from_secs(45));
            if force_ipv4 {
                cb = cb.local_address(Some(std::net::IpAddr::V4(std::net::Ipv4Addr::UNSPECIFIED)));
            }
            cb
        })
        .on_before_exit(|| {
            #[cfg(windows)]
            restore_all_notch_wndprocs();
        })
        .build()
        .map_err(|e| format!("{:#}", e))
}

#[cfg(not(feature = "self-updater"))]
pub async fn run_check(
    app: AppHandle,
    _shared_cfg: SharedState,
    updater_state: SharedUpdaterState,
    _manual: bool,
) -> Result<UpdateStatusPayload, String> {
    let cur = app.package_info().version.to_string();
    let snap = UpdateStatusPayload {
        status: "up_to_date".to_string(),
        current_version: cur,
        latest_version: String::new(),
        release_notes: String::new(),
        release_date: String::new(),
        downloaded_bytes: 0,
        total_bytes: 0,
        progress_pct: 0,
        is_msix: true,
        error: String::new(),
        last_checked_ts: unix_now(),
    };
    if let Ok(mut st) = updater_state.0.status.lock() {
        *st = snap.clone();
    }
    emit_status(&app, &snap);
    Ok(snap)
}

#[cfg(feature = "self-updater")]
pub async fn run_check(
    app: AppHandle,
    shared_cfg: SharedState,
    updater_state: SharedUpdaterState,
    manual: bool,
) -> Result<UpdateStatusPayload, String> {
    #[cfg(windows)]
    if is_packaged_app() {
        let cur = app.package_info().version.to_string();
        let snap = UpdateStatusPayload {
            status: "up_to_date".to_string(),
            current_version: cur,
            latest_version: String::new(),
            release_notes: String::new(),
            release_date: String::new(),
            downloaded_bytes: 0,
            total_bytes: 0,
            progress_pct: 0,
            is_msix: true,
            error: String::new(),
            last_checked_ts: unix_now(),
        };
        if let Ok(mut st) = updater_state.0.status.lock() {
            *st = snap.clone();
        }
        emit_status(&app, &snap);
        return Ok(snap);
    }

    if updater_state.0.busy.swap(true, Ordering::SeqCst) {
        let cur = updater_state
            .0
            .status
            .lock()
            .map(|s| s.clone())
            .unwrap_or_else(|_| UpdateStatusPayload::new(app.package_info().version.to_string(), false));
        return Ok(cur);
    }

    let current_ver = app.package_info().version.to_string();
    let checking_payload = {
        let mut st = updater_state.0.status.lock().unwrap();
        st.status = "checking".to_string();
        st.current_version = current_ver.clone();
        st.error.clear();
        st.clone()
    };
    emit_status(&app, &checking_payload);

    // Try IPv4 first (bypasses stalled ISP IPv6 routes on release-assets.githubusercontent.com),
    // falling back automatically to default dual-stack networking if needed.
    // Note: total timeout applies ONLY to metadata check here; run_install uses a generous 30m cap.
    let mut check_res = match build_updater_instance(&app, true, 1800) {
        Ok(updater) => updater.check().await.map_err(|e| format!("{:#}", e)),
        Err(e) => Err(e),
    };
    if check_res.is_err() {
        if let Ok(fallback_updater) = build_updater_instance(&app, false, 1800) {
            if let Ok(res_dual) = fallback_updater.check().await {
                check_res = Ok(res_dual);
            }
        }
    }

    updater_state.0.busy.store(false, Ordering::SeqCst);

    match check_res {
        Ok(Some(update)) => {
            let latest_ver = update.version.clone();
            let notes = update.body.clone().unwrap_or_default();
            let rel_date = update
                .date
                .map(|d| format!("{:04}-{:02}-{:02}", d.year(), d.month() as u8, d.day()))
                .unwrap_or_default();
            let now_ts = unix_now();

            if let Ok(mut cache) = updater_state.0.pending_update.lock() {
                *cache = Some(update);
            }

            let (skipped_ver, dismissed_ts) = {
                let mut cfg = shared_cfg.0.config.lock().unwrap();
                cfg.last_auto_update_check_ts = now_ts;
                save_config_to_disk(&cfg);
                (cfg.skipped_update_version.clone(), cfg.last_update_dismissed_ts)
            };

            let payload = {
                let mut st = updater_state.0.status.lock().unwrap();
                st.status = "available".to_string();
                st.current_version = current_ver;
                st.latest_version = latest_ver.clone();
                st.release_notes = notes;
                st.release_date = rel_date;
                st.downloaded_bytes = 0;
                st.total_bytes = 0;
                st.progress_pct = 0;
                st.error.clear();
                st.last_checked_ts = now_ts;
                st.clone()
            };

            emit_status(&app, &payload);
            let dismissed_recently =
                dismissed_ts > 0 && now_ts.saturating_sub(dismissed_ts) < AUTO_CHECK_INTERVAL_SECS;
            if manual || (skipped_ver != latest_ver && !dismissed_recently) {
                #[cfg(windows)]
                UPDATE_POPUP_OPEN.store(true, Ordering::SeqCst);
                let _ = app.emit("notch-update-available", &payload);
            }
            debug_log(&format!("[updater] Update available: v{}", latest_ver));
            Ok(payload)
        }
        Ok(None) => {
            let now_ts = unix_now();
            if let Ok(mut cache) = updater_state.0.pending_update.lock() {
                *cache = None;
            }
            if let Ok(mut cfg) = shared_cfg.0.config.lock() {
                cfg.last_auto_update_check_ts = now_ts;
                save_config_to_disk(&cfg);
            }
            let payload = {
                let mut st = updater_state.0.status.lock().unwrap();
                st.status = "up_to_date".to_string();
                st.current_version = current_ver.clone();
                st.latest_version = current_ver;
                st.release_notes.clear();
                st.release_date.clear();
                st.downloaded_bytes = 0;
                st.total_bytes = 0;
                st.progress_pct = 0;
                st.error.clear();
                st.last_checked_ts = now_ts;
                st.clone()
            };
            emit_status(&app, &payload);
            Ok(payload)
        }
        Err(err) => {
            let raw = err;
            debug_log(&format!("[updater] Check error (manual={}): {}", manual, raw));
            let msg = friendly_update_error(&raw);
            let payload = {
                let mut st = updater_state.0.status.lock().unwrap();
                if manual {
                    st.status = "error".to_string();
                    st.error = msg.clone();
                } else if st.status == "checking" {
                    st.status = "idle".to_string();
                    st.error.clear();
                }
                st.clone()
            };
            emit_status(&app, &payload);
            if manual {
                Err(msg)
            } else {
                Ok(payload)
            }
        }
    }
}

#[cfg(not(feature = "self-updater"))]
pub async fn run_install(
    _app: AppHandle,
    _updater_state: SharedUpdaterState,
) -> Result<(), String> {
    Ok(())
}

#[cfg(feature = "self-updater")]
pub async fn run_install(
    app: AppHandle,
    updater_state: SharedUpdaterState,
) -> Result<(), String> {
    if updater_state.0.busy.swap(true, Ordering::SeqCst) {
        return Err("Update already in progress.".to_string());
    }

    let cached_update = updater_state
        .0
        .pending_update
        .lock()
        .ok()
        .and_then(|g| g.clone());

    let update = match cached_update {
        Some(u) => u,
        None => {
            let mut res = match build_updater_instance(&app, true, 1800) {
                Ok(updater) => updater.check().await.map_err(|e| format!("{:#}", e)),
                Err(e) => Err(e),
            };
            if res.is_err() {
                if let Ok(fallback_updater) = build_updater_instance(&app, false, 1800) {
                    if let Ok(res_dual) = fallback_updater.check().await {
                        res = Ok(res_dual);
                    }
                }
            }
            match res {
                Ok(Some(u)) => u,
                Ok(None) => {
                    updater_state.0.busy.store(false, Ordering::SeqCst);
                    return Err("Notchiey is already on the latest version.".to_string());
                }
                Err(e) => {
                    updater_state.0.busy.store(false, Ordering::SeqCst);
                    let msg = friendly_update_error(&e);
                    let payload = {
                        let mut st = updater_state.0.status.lock().unwrap();
                        st.status = "error".to_string();
                        st.error = msg.clone();
                        st.clone()
                    };
                    emit_status(&app, &payload);
                    return Err(msg);
                }
            }
        }
    };

    let target_ver = update.version.clone();
    let start_payload = {
        let mut st = updater_state.0.status.lock().unwrap();
        st.status = "downloading".to_string();
        st.latest_version = target_ver.clone();
        st.downloaded_bytes = 0;
        st.total_bytes = 0;
        st.progress_pct = 0;
        st.error.clear();
        st.clone()
    };
    emit_status(&app, &start_payload);

    let downloaded_acc = Arc::new(std::sync::atomic::AtomicU64::new(0));
    let last_pct = Arc::new(std::sync::atomic::AtomicU8::new(255));
    let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));

    let app_p = app.clone();
    let st_p = updater_state.clone();
    let acc_p = downloaded_acc.clone();
    let pct_p = last_pct.clone();
    let last_p = last_emit.clone();

    let app_f = app.clone();
    let st_f = updater_state.clone();

    let res = update
        .download_and_install(
            move |chunk_len, content_len| {
                let total_dl =
                    acc_p.fetch_add(chunk_len as u64, Ordering::SeqCst) + chunk_len as u64;
                let total = content_len.unwrap_or(0);
                let pct = if total > 0 {
                    ((total_dl.saturating_mul(100)) / total).min(100) as u8
                } else {
                    0
                };
                let prev_pct = pct_p.load(Ordering::Relaxed);
                let should_emit = last_p
                    .lock()
                    .map(|mut t| {
                        if pct == 100 || (pct != prev_pct && t.elapsed() >= Duration::from_millis(200)) {
                            *t = Instant::now();
                            true
                        } else {
                            false
                        }
                    })
                    .unwrap_or(false);
                if should_emit {
                    pct_p.store(pct, Ordering::Relaxed);
                    let snap = {
                        let mut st = st_p.0.status.lock().unwrap();
                        st.downloaded_bytes = total_dl;
                        st.total_bytes = total;
                        st.progress_pct = pct;
                        st.clone()
                    };
                    emit_status(&app_p, &snap);
                }
            },
            move || {
                let snap = {
                    let mut st = st_f.0.status.lock().unwrap();
                    st.status = "installing".to_string();
                    st.progress_pct = 100;
                    st.clone()
                };
                emit_status(&app_f, &snap);
                let _ = app_f.emit("notch-update-installing", &snap);
            },
        )
        .await;

    updater_state.0.busy.store(false, Ordering::SeqCst);

    if let Err(err) = res {
        // Clear stale cached handle so a retry cleanly fetches fresh metadata
        if let Ok(mut cache) = updater_state.0.pending_update.lock() {
            *cache = None;
        }
        let msg = friendly_update_error(&err.to_string());
        debug_log(&format!("[updater] Install failed: {}", err));
        let payload = {
            let mut st = updater_state.0.status.lock().unwrap();
            st.status = "error".to_string();
            st.error = msg.clone();
            st.clone()
        };
        emit_status(&app, &payload);
        return Err(msg);
    }

    Ok(())
}

#[tauri::command]
pub fn get_update_status(
    shared_cfg: State<'_, SharedState>,
    updater_state: State<'_, SharedUpdaterState>,
) -> UpdateStatusPayload {
    let mut snap = updater_state.0.status.lock().unwrap().clone();
    if snap.last_checked_ts == 0 {
        if let Ok(cfg) = shared_cfg.0.config.lock() {
            snap.last_checked_ts = cfg.last_auto_update_check_ts;
        }
    }
    snap
}

#[tauri::command]
pub async fn check_app_update(
    app: AppHandle,
    shared_cfg: State<'_, SharedState>,
    updater_state: State<'_, SharedUpdaterState>,
    manual: Option<bool>,
) -> Result<UpdateStatusPayload, String> {
    run_check(
        app,
        shared_cfg.inner().clone(),
        updater_state.inner().clone(),
        manual.unwrap_or(true),
    )
    .await
}

#[tauri::command]
pub async fn install_app_update(
    app: AppHandle,
    updater_state: State<'_, SharedUpdaterState>,
) -> Result<(), String> {
    run_install(app, updater_state.inner().clone()).await
}

#[tauri::command]
pub fn set_update_popup_open(open: bool) {
    #[cfg(windows)]
    UPDATE_POPUP_OPEN.store(open, Ordering::SeqCst);
}

#[tauri::command]
pub fn skip_update_version(
    app: AppHandle,
    shared_cfg: State<'_, SharedState>,
    version: String,
) {
    #[cfg(windows)]
    UPDATE_POPUP_OPEN.store(false, Ordering::SeqCst);
    let snapshot = {
        let mut cfg = shared_cfg.0.config.lock().unwrap();
        cfg.skipped_update_version = version.trim().to_string();
        cfg.last_update_dismissed_ts = unix_now();
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
    let _ = app.emit("notch-update-dismiss", ());
}

#[tauri::command]
pub fn dismiss_update_popup(app: AppHandle, shared_cfg: State<'_, SharedState>) {
    #[cfg(windows)]
    UPDATE_POPUP_OPEN.store(false, Ordering::SeqCst);
    if let Ok(mut cfg) = shared_cfg.0.config.lock() {
        cfg.last_update_dismissed_ts = unix_now();
        save_config_to_disk(&cfg);
    }
    let _ = app.emit("notch-update-dismiss", ());
}

#[cfg(feature = "self-updater")]
pub fn spawn_auto_update_checker(
    app: AppHandle,
    shared_cfg: SharedState,
    updater_state: SharedUpdaterState,
) {
    std::thread::spawn(move || {
        // After PC boot: stay quiet at least until 10 minutes of OS uptime (min 2 min after app launch)
        // so Windows startup remains zero-lag and non-intrusive.
        let initial_wait_secs = {
            #[cfg(windows)]
            {
                let uptime_ms = unsafe { GetTickCount64() };
                if uptime_ms < BOOT_QUIET_UPTIME_MS {
                    ((BOOT_QUIET_UPTIME_MS - uptime_ms) / 1000).max(POST_LAUNCH_SETTLE_SECS)
                } else {
                    POST_LAUNCH_SETTLE_SECS
                }
            }
            #[cfg(not(windows))]
            {
                POST_LAUNCH_SETTLE_SECS
            }
        };
        std::thread::sleep(Duration::from_secs(initial_wait_secs));

        loop {
            if crate::UNINSTALLING.load(Ordering::SeqCst) {
                break;
            }
            let (enabled, last_ts) = shared_cfg
                .0
                .config
                .lock()
                .map(|c| (c.auto_check_updates, c.last_auto_update_check_ts))
                .unwrap_or((false, 0));

            if !enabled {
                std::thread::sleep(Duration::from_secs(4 * 3600));
                continue;
            }

            let elapsed = unix_now().saturating_sub(last_ts);
            if last_ts == 0 || elapsed >= AUTO_CHECK_INTERVAL_SECS {
                let res = tauri::async_runtime::block_on(run_check(
                    app.clone(),
                    shared_cfg.clone(),
                    updater_state.clone(),
                    false,
                ));
                // If offline/transient error, silently retry after 30 minutes; once checked today, sleep up to 6h slices.
                let next_wait = if res.is_ok() { 6 * 3600 } else { 1800 };
                std::thread::sleep(Duration::from_secs(next_wait));
            } else {
                let remaining = AUTO_CHECK_INTERVAL_SECS.saturating_sub(elapsed);
                std::thread::sleep(Duration::from_secs(remaining.clamp(60, 6 * 3600)));
            }
        }
    });
}

#[cfg(feature = "self-updater")]
pub fn spawn_tray_update_check(app: &AppHandle) {
    let app_c = app.clone();
    let cfg_c = app.state::<SharedState>().inner().clone();
    let upd_c = app.state::<SharedUpdaterState>().inner().clone();
    #[cfg(windows)]
    show_control_center_safe(&app_c, &cfg_c);
    let app_f = app_c.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(240));
        let _ = app_f.emit("control-focus-tab", "updates".to_string());
        let _ = tauri::async_runtime::block_on(run_check(app_c, cfg_c, upd_c, true));
    });
}
