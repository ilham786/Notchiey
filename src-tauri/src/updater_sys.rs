use crate::config::{debug_log, save_config_to_disk};
use crate::state::SharedState;
use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[cfg(windows)]
use crate::config::is_packaged_app;
#[cfg(windows)]
use crate::window_manager::{restore_all_notch_wndprocs, show_control_center_safe};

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
    pub pending_update: Mutex<Option<Update>>,
    pub busy: AtomicBool,
}

#[derive(Clone)]
pub struct SharedUpdaterState(pub Arc<UpdaterInner>);

impl SharedUpdaterState {
    pub fn new(current_version: String) -> Self {
        #[cfg(windows)]
        let packaged = is_packaged_app();
        #[cfg(not(windows))]
        let packaged = false;

        Self(Arc::new(UpdaterInner {
            status: Mutex::new(UpdateStatusPayload::new(current_version, packaged)),
            pending_update: Mutex::new(None),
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

    let builder = app
        .updater_builder()
        .timeout(Duration::from_secs(20))
        .on_before_exit(|| {
            #[cfg(windows)]
            restore_all_notch_wndprocs();
        });

    let check_res = match builder.build() {
        Ok(updater) => updater.check().await,
        Err(e) => Err(e),
    };

    updater_state.0.busy.store(false, Ordering::SeqCst);

    match check_res {
        Ok(Some(update)) => {
            let latest_ver = update.version.clone();
            let notes = update.body.clone().unwrap_or_default();
            let rel_date = update
                .date
                .map(|d| format!("{:04}-{:02}-{:02}", d.year(), d.month() as u8, d.day()))
                .unwrap_or_default();

            if let Ok(mut cache) = updater_state.0.pending_update.lock() {
                *cache = Some(update);
            }

            let skipped_ver = shared_cfg
                .0
                .config
                .lock()
                .map(|c| c.skipped_update_version.clone())
                .unwrap_or_default();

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
                st.last_checked_ts = unix_now();
                st.clone()
            };

            emit_status(&app, &payload);
            if manual || skipped_ver != latest_ver {
                let _ = app.emit("notch-update-available", &payload);
            }
            debug_log(&format!("[updater] Update available: v{}", latest_ver));
            Ok(payload)
        }
        Ok(None) => {
            if let Ok(mut cache) = updater_state.0.pending_update.lock() {
                *cache = None;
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
                st.last_checked_ts = unix_now();
                st.clone()
            };
            emit_status(&app, &payload);
            Ok(payload)
        }
        Err(err) => {
            let raw = err.to_string();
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
            let updater = app
                .updater_builder()
                .timeout(Duration::from_secs(20))
                .on_before_exit(|| {
                    #[cfg(windows)]
                    restore_all_notch_wndprocs();
                })
                .build()
                .map_err(|e| friendly_update_error(&e.to_string()))?;

            match updater.check().await {
                Ok(Some(u)) => u,
                Ok(None) => {
                    updater_state.0.busy.store(false, Ordering::SeqCst);
                    return Err("Notchiey is already on the latest version.".to_string());
                }
                Err(e) => {
                    updater_state.0.busy.store(false, Ordering::SeqCst);
                    let msg = friendly_update_error(&e.to_string());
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
    let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));

    let app_p = app.clone();
    let st_p = updater_state.clone();
    let acc_p = downloaded_acc.clone();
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
                let should_emit = last_p
                    .lock()
                    .map(|mut t| {
                        if t.elapsed() >= Duration::from_millis(110) || pct == 100 {
                            *t = Instant::now();
                            true
                        } else {
                            false
                        }
                    })
                    .unwrap_or(true);
                if should_emit {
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
pub fn get_update_status(updater_state: State<'_, SharedUpdaterState>) -> UpdateStatusPayload {
    updater_state.0.status.lock().unwrap().clone()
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
pub fn skip_update_version(
    app: AppHandle,
    shared_cfg: State<'_, SharedState>,
    version: String,
) {
    let snapshot = {
        let mut cfg = shared_cfg.0.config.lock().unwrap();
        cfg.skipped_update_version = version.trim().to_string();
        save_config_to_disk(&cfg);
        cfg.clone()
    };
    let _ = app.emit("config-updated", snapshot);
    let _ = app.emit("notch-update-dismiss", ());
}

#[tauri::command]
pub fn dismiss_update_popup(app: AppHandle) {
    let _ = app.emit("notch-update-dismiss", ());
}

pub fn spawn_auto_update_checker(
    app: AppHandle,
    shared_cfg: SharedState,
    updater_state: SharedUpdaterState,
) {
    std::thread::spawn(move || {
        // Wait cleanly after cold-start so animations & media hydrate with 0 startup lag
        std::thread::sleep(Duration::from_secs(14));

        loop {
            let enabled = shared_cfg
                .0
                .config
                .lock()
                .map(|c| c.auto_check_updates && !crate::UNINSTALLING.load(Ordering::SeqCst))
                .unwrap_or(false);
            if enabled {
                let _ = tauri::async_runtime::block_on(run_check(
                    app.clone(),
                    shared_cfg.clone(),
                    updater_state.clone(),
                    false,
                ));
            }
            // Re-check quietly every 12 hours while running in tray
            std::thread::sleep(Duration::from_secs(12 * 3600));
        }
    });
}

pub fn spawn_tray_update_check(app: &AppHandle) {
    let app_c = app.clone();
    let cfg_c = app.state::<SharedState>().inner().clone();
    let upd_c = app.state::<SharedUpdaterState>().inner().clone();
    #[cfg(windows)]
    show_control_center_safe(&app_c, &cfg_c);
    let app_f = app_c.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(240));
        let _ = app_f.emit("control-focus-tab", "about".to_string());
        let _ = tauri::async_runtime::block_on(run_check(app_c, cfg_c, upd_c, true));
    });
}
