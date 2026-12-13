use crate::config::debug_log;
use crate::state::SharedState;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

const MAX_NOTIFICATIONS: usize = 80;
const COALESCE_WINDOW_MS: u64 = 4_000;
const WIN_EPOCH_DIFF_MS: i64 = 11_644_473_600_000;

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct NotificationItem {
    pub id: u64,
    #[serde(default)]
    pub win_id: Option<u32>,
    pub title: String,
    pub source: String,
    pub body: String,
    /// "social" | "apps" | "system" | "network"
    pub category: String,
    /// "bell" | "chat" | "mail" | "browser" | "code" | "shield" | "clip" | "network" | "usb" | "battery" | "bt" | "audio" | "bright" | "kb" | "timer" | "water" | "calendar" | "shelf"
    pub icon: String,
    /// "ok" | "c1" | "c2" | "c3" | "warn" | "danger"
    pub accent: String,
    pub timestamp_ms: u64,
    pub read: bool,
}

#[derive(Clone, Serialize, Debug)]
pub struct NotificationsSyncPayload {
    pub items: Vec<NotificationItem>,
    pub unread: usize,
    pub latest: Option<NotificationItem>,
    pub win_access: String,
}

pub struct NotificationHub {
    next_id: u64,
    pub items: Vec<NotificationItem>,
    pub win_access: String,
    seen_win_ids: HashSet<u32>,
    dismissed_win_ids: HashSet<u32>,
    /// Key -> (id, last_timestamp_ms) for coalescing rapid repeated events (e.g. volume/brightness ticks)
    coalesce: HashMap<String, (u64, u64)>,
}

impl Default for NotificationHub {
    fn default() -> Self {
        Self {
            next_id: 1,
            items: Vec::new(),
            win_access: "checking".to_string(),
            seen_win_ids: HashSet::new(),
            dismissed_win_ids: HashSet::new(),
            coalesce: HashMap::new(),
        }
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn normalize_category(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "social" | "socials" | "chat" | "mail" => "social".to_string(),
        "apps" | "app" => "apps".to_string(),
        "network" | "net" => "network".to_string(),
        _ => "system".to_string(),
    }
}

impl NotificationHub {
    pub fn snapshot(&self, latest: Option<NotificationItem>) -> NotificationsSyncPayload {
        let unread = self.items.iter().filter(|n| !n.read).count();
        NotificationsSyncPayload {
            items: self.items.clone(),
            unread,
            latest,
            win_access: self.win_access.clone(),
        }
    }

    pub fn push(
        &mut self,
        title: String,
        source: String,
        body: String,
        category: String,
        icon: String,
        accent: String,
        dedupe_key: Option<&str>,
    ) -> NotificationItem {
        let ts = now_ms();
        let cat = normalize_category(&category);

        if let Some(key) = dedupe_key {
            if let Some(&(existing_id, prev_ts)) = self.coalesce.get(key) {
                if ts.saturating_sub(prev_ts) <= COALESCE_WINDOW_MS {
                    if let Some(pos) = self.items.iter().position(|n| n.id == existing_id) {
                        let mut updated = self.items.remove(pos);
                        updated.title = title;
                        updated.source = source;
                        updated.body = body;
                        updated.category = cat;
                        updated.icon = icon;
                        updated.accent = accent;
                        updated.timestamp_ms = ts;
                        updated.read = false;
                        self.items.insert(0, updated.clone());
                        self.items.sort_by(|a, b| b.timestamp_ms.cmp(&a.timestamp_ms));
                        self.coalesce.insert(key.to_string(), (existing_id, ts));
                        return updated;
                    }
                }
            }
        }

        let id = self.next_id;
        self.next_id += 1;

        let item = NotificationItem {
            id,
            win_id: None,
            title,
            source,
            body,
            category: cat,
            icon,
            accent,
            timestamp_ms: ts,
            read: false,
        };

        self.items.insert(0, item.clone());
        self.items.sort_by(|a, b| b.timestamp_ms.cmp(&a.timestamp_ms));
        if self.items.len() > MAX_NOTIFICATIONS {
            self.items.truncate(MAX_NOTIFICATIONS);
        }

        if let Some(key) = dedupe_key {
            self.coalesce.insert(key.to_string(), (id, ts));
        }

        item
    }

    pub fn ingest_windows_batch(
        &mut self,
        fetched: Vec<WinToastRecord>,
        mark_old_read: bool,
    ) -> (bool, Option<NotificationItem>) {
        let now = now_ms();
        let mut changed = false;
        let mut newest_unseen: Option<NotificationItem> = None;

        for rec in fetched {
            if self.dismissed_win_ids.contains(&rec.win_id) || self.seen_win_ids.contains(&rec.win_id) {
                continue;
            }
            self.seen_win_ids.insert(rec.win_id);

            let id = self.next_id;
            self.next_id += 1;

            let is_recent = now.saturating_sub(rec.timestamp_ms) <= 120_000;
            let read = mark_old_read && !is_recent;

            let item = NotificationItem {
                id,
                win_id: Some(rec.win_id),
                title: rec.title,
                source: rec.source,
                body: rec.body,
                category: rec.category,
                icon: rec.icon,
                accent: rec.accent,
                timestamp_ms: rec.timestamp_ms,
                read,
            };

            let should_announce = !mark_old_read || is_recent;
            if should_announce
                && newest_unseen
                    .as_ref()
                    .map(|p| item.timestamp_ms >= p.timestamp_ms)
                    .unwrap_or(true)
            {
                newest_unseen = Some(item.clone());
            }

            self.items.push(item);
            changed = true;
        }

        if changed {
            self.items.sort_by(|a, b| b.timestamp_ms.cmp(&a.timestamp_ms));
            if self.items.len() > MAX_NOTIFICATIONS {
                self.items.truncate(MAX_NOTIFICATIONS);
            }
        }

        (changed, if mark_old_read { None } else { newest_unseen })
    }

    pub fn dismiss(&mut self, id: u64) -> Option<u32> {
        let pos = self.items.iter().position(|n| n.id == id)?;
        let removed = self.items.remove(pos);
        if let Some(wid) = removed.win_id {
            self.dismissed_win_ids.insert(wid);
        }
        Some(removed.win_id.unwrap_or(0))
    }

    pub fn clear(&mut self, category: Option<&str>) -> Vec<u32> {
        let mut removed_wids = Vec::new();
        let cat_norm = category.map(|c| c.trim().to_ascii_lowercase());
        let all_clear = matches!(cat_norm.as_deref(), None | Some("") | Some("all"));

        let mut kept = Vec::with_capacity(self.items.len());
        let target_norm = cat_norm.as_deref().map(normalize_category);
        for item in self.items.drain(..) {
            let should_remove = if all_clear {
                true
            } else {
                Some(&item.category) == target_norm.as_ref()
            };
            if should_remove {
                if let Some(wid) = item.win_id {
                    self.dismissed_win_ids.insert(wid);
                    removed_wids.push(wid);
                }
            } else {
                kept.push(item);
            }
        }
        let changed = self.items.len() != kept.len() || !removed_wids.is_empty();
        self.items = kept;
        if changed && removed_wids.is_empty() {
            // Marker to still emit sync when local-only items were cleared
            removed_wids.push(0);
        }
        removed_wids
    }

    pub fn mark_all_read(&mut self) -> bool {
        let mut changed = false;
        for item in &mut self.items {
            if !item.read {
                item.read = true;
                changed = true;
            }
        }
        changed
    }
}

pub struct WinToastRecord {
    pub win_id: u32,
    pub title: String,
    pub source: String,
    pub body: String,
    pub category: String,
    pub icon: String,
    pub accent: String,
    pub timestamp_ms: u64,
}

fn classify_windows_toast(
    source: &str,
    aumid: &str,
    title: &str,
    body: &str,
) -> (String, String, String) {
    let hay = format!(
        "{} {} {} {}",
        source.to_ascii_lowercase(),
        aumid.to_ascii_lowercase(),
        title.to_ascii_lowercase(),
        body.to_ascii_lowercase()
    );

    // 1. Network & connectivity alerts
    if [
        "wi-fi",
        "wifi",
        "ethernet",
        "network",
        "vpn",
        "wireguard",
        "tailscale",
        "offline",
        "no internet",
        "hotspot",
    ]
    .iter()
    .any(|k| hay.contains(k))
    {
        let warn = hay.contains("disconnect") || hay.contains("offline") || hay.contains("no internet");
        return (
            "network".to_string(),
            "network".to_string(),
            if warn { "warn" } else { "ok" }.to_string(),
        );
    }

    // 2. Email apps
    if ["outlook", "gmail", "mail", "thunderbird", "proton mail", "bluemail"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return ("social".to_string(), "mail".to_string(), "c2".to_string());
    }

    // 3. Socials & Messaging (WhatsApp, Discord, Telegram, Phone Link, Instagram, X, Slack, etc.)
    if [
        "whatsapp",
        "discord",
        "telegram",
        "instagram",
        "messenger",
        "facebook",
        "snapchat",
        "reddit",
        "twitter",
        "threads",
        "tiktok",
        "linkedin",
        "signal",
        "slack",
        "teams",
        "yourphone",
        "phone link",
        "skype",
        "viber",
        "wechat",
        "line",
        "zoom",
        "messages",
    ]
    .iter()
    .any(|k| hay.contains(k))
    {
        return ("social".to_string(), "chat".to_string(), "c1".to_string());
    }

    // 4. Security / Hardware / Windows System
    if [
        "windows security",
        "defender",
        "firewall",
        "antivirus",
        "virus",
        "threat",
    ]
    .iter()
    .any(|k| hay.contains(k))
    {
        let danger = hay.contains("threat") || hay.contains("found") || hay.contains("blocked");
        return (
            "system".to_string(),
            "shield".to_string(),
            if danger { "danger" } else { "ok" }.to_string(),
        );
    }
    if hay.contains("bluetooth") {
        return ("system".to_string(), "bt".to_string(), "c3".to_string());
    }
    if hay.contains("battery") || hay.contains("charger") || hay.contains("power") {
        let low = hay.contains("low") || hay.contains("critical");
        return (
            "system".to_string(),
            "battery".to_string(),
            if low { "warn" } else { "ok" }.to_string(),
        );
    }
    if hay.contains("usb") || hay.contains("drive") || hay.contains("storage") {
        return ("system".to_string(), "usb".to_string(), "ok".to_string());
    }
    if hay.contains("snipping") || hay.contains("screenshot") || hay.contains("clipboard") {
        return ("system".to_string(), "clip".to_string(), "c1".to_string());
    }
    if [
        "windows update",
        "windows",
        "system",
        "settings",
        "explorer",
        "onedrive",
        "microsoft store",
    ]
    .iter()
    .any(|k| source.to_ascii_lowercase().contains(k) || aumid.to_ascii_lowercase().starts_with("windows."))
    {
        return ("system".to_string(), "bell".to_string(), "c2".to_string());
    }

    // 5. Dev & Browser & Productivity Apps
    if ["code", "vscode", "github", "git", "terminal", "powershell", "jetbrains"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return ("apps".to_string(), "code".to_string(), "c3".to_string());
    }
    if ["chrome", "edge", "firefox", "brave", "opera", "vivaldi", "browser"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return ("apps".to_string(), "browser".to_string(), "c2".to_string());
    }
    if ["spotify", "music", "audio", "vlc", "foobar"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return ("apps".to_string(), "audio".to_string(), "c1".to_string());
    }

    ("apps".to_string(), "bell".to_string(), "c3".to_string())
}

#[cfg(windows)]
fn read_winrt_notifications() -> Result<(String, Vec<WinToastRecord>), String> {
    use windows::core::HSTRING;
    use windows::UI::Notifications::Management::{
        UserNotificationListener, UserNotificationListenerAccessStatus,
    };
    use windows::UI::Notifications::NotificationKinds;

    let listener = UserNotificationListener::Current().map_err(|e| e.to_string())?;
    let mut status = listener.GetAccessStatus().unwrap_or(UserNotificationListenerAccessStatus::Unspecified);
    if status == UserNotificationListenerAccessStatus::Unspecified {
        status = listener
            .RequestAccessAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?;
    }

    let status_lbl = match status {
        UserNotificationListenerAccessStatus::Allowed => "allowed",
        UserNotificationListenerAccessStatus::Denied => "denied",
        _ => "unspecified",
    }
    .to_string();

    if status != UserNotificationListenerAccessStatus::Allowed {
        return Ok((status_lbl, Vec::new()));
    }

    let list = listener
        .GetNotificationsAsync(NotificationKinds::Toast)
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;

    let count = list.Size().unwrap_or(0);
    let mut out = Vec::with_capacity(count as usize);
    let toast_template = HSTRING::from("ToastGeneric");

    for idx in 0..count {
        let Ok(item) = list.GetAt(idx) else {
            continue;
        };
        let win_id = item.Id().unwrap_or(0);
        if win_id == 0 {
            continue;
        }

        let source = item
            .AppInfo()
            .and_then(|ai| ai.DisplayInfo())
            .and_then(|di| di.DisplayName())
            .map(|s| s.to_string())
            .unwrap_or_else(|_| "Windows".to_string());

        let aumid = item
            .AppInfo()
            .and_then(|ai| ai.AppUserModelId())
            .map(|s| s.to_string())
            .unwrap_or_default();

        let ts_ms = item
            .CreationTime()
            .map(|dt| ((dt.UniversalTime / 10_000) - WIN_EPOCH_DIFF_MS).max(0) as u64)
            .unwrap_or_else(|_| now_ms());

        let mut lines: Vec<String> = Vec::new();
        if let Ok(notif) = item.Notification() {
            if let Ok(visual) = notif.Visual() {
                let binding = visual
                    .GetBinding(&toast_template)
                    .ok()
                    .or_else(|| visual.Bindings().ok().and_then(|b| b.GetAt(0).ok()));
                if let Some(b) = binding {
                    if let Ok(text_els) = b.GetTextElements() {
                        let tlen = text_els.Size().unwrap_or(0);
                        for ti in 0..tlen {
                            if let Ok(tel) = text_els.GetAt(ti) {
                                if let Ok(txt) = tel.Text() {
                                    let s = txt.to_string().trim().to_string();
                                    if !s.is_empty() {
                                        lines.push(s);
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        let title = if let Some(first) = lines.first() {
            first.clone()
        } else {
            source.clone()
        };
        let body = if lines.len() > 1 {
            lines[1..].join(" · ")
        } else {
            format!("Notification from {source}")
        };

        let (category, icon, accent) = classify_windows_toast(&source, &aumid, &title, &body);
        out.push(WinToastRecord {
            win_id,
            title,
            source,
            body,
            category,
            icon,
            accent,
            timestamp_ms: ts_ms,
        });
    }

    Ok((status_lbl, out))
}

#[cfg(windows)]
pub fn remove_windows_notification(win_id: u32) {
    if win_id == 0 {
        return;
    }
    use windows::UI::Notifications::Management::{
        UserNotificationListener, UserNotificationListenerAccessStatus,
    };
    if let Ok(listener) = UserNotificationListener::Current() {
        if let Ok(op) = listener.RequestAccessAsync() {
            if op.get().ok() == Some(UserNotificationListenerAccessStatus::Allowed) {
                let _ = listener.RemoveNotification(win_id);
            }
        }
    }
}

#[cfg(not(windows))]
pub fn remove_windows_notification(_win_id: u32) {}

pub fn sync_from_windows_once(app: &AppHandle, state: &SharedState, initial_seed: bool) -> NotificationsSyncPayload {
    #[cfg(windows)]
    {
        match read_winrt_notifications() {
            Ok((access_status, fetched)) => {
                let snap = {
                    let Ok(mut hub) = state.0.notifications.lock() else {
                        return NotificationsSyncPayload {
                            items: Vec::new(),
                            unread: 0,
                            latest: None,
                            win_access: access_status,
                        };
                    };
                    hub.win_access = access_status;
                    let (changed, newest) = hub.ingest_windows_batch(fetched, initial_seed);
                    if !changed && !initial_seed {
                        return hub.snapshot(None);
                    }
                    hub.snapshot(newest)
                };
                let _ = app.emit("notifications-sync", snap.clone());
                return snap;
            }
            Err(err) => {
                debug_log(&format!("[notif] winrt poll warn: {err}"));
            }
        }
    }

    state
        .0
        .notifications
        .lock()
        .map(|h| h.snapshot(None))
        .unwrap_or(NotificationsSyncPayload {
            items: Vec::new(),
            unread: 0,
            latest: None,
            win_access: "unsupported".to_string(),
        })
}

fn seed_initial_system_status(app: &AppHandle, state: &SharedState) {
    let stats = state
        .0
        .system_stats
        .lock()
        .map(|s| s.latest.clone())
        .unwrap_or_default();

    let (net_title, net_body, net_acc) = match stats.net_kind.as_str() {
        "wifi" => (
            "Wi-Fi Connected".to_string(),
            if stats.net_label.is_empty() {
                "Wireless connection active".to_string()
            } else {
                stats.net_label.clone()
            },
            "ok",
        ),
        "lan" => (
            "Ethernet Connected".to_string(),
            if stats.net_label.is_empty() {
                "Wired connection active".to_string()
            } else {
                stats.net_label.clone()
            },
            "ok",
        ),
        _ => (
            "Network Offline".to_string(),
            "No active internet connection".to_string(),
            "warn",
        ),
    };

    {
        if let Ok(mut hub) = state.0.notifications.lock() {
            let mut item = hub.push(
                net_title,
                "Network".to_string(),
                net_body,
                "network".to_string(),
                "network".to_string(),
                net_acc.to_string(),
                Some("boot:net"),
            );
            item.read = true;
            if let Some(first) = hub.items.iter_mut().find(|n| n.id == item.id) {
                first.read = true;
            }
        }
    }

    let snap = sync_from_windows_once(app, state, true);
    let _ = app.emit("notifications-sync", snap);
}

pub fn spawn_windows_notification_watcher(app: AppHandle, state: SharedState) {
    std::thread::spawn(move || {
        // Give system_stats one initial sample first so initial Network status is accurate
        std::thread::sleep(Duration::from_millis(900));
        seed_initial_system_status(&app, &state);

        loop {
            std::thread::sleep(Duration::from_millis(2400));
            let enabled = state
                .0
                .runtime
                .lock()
                .map(|rt| rt.enable_notifications)
                .unwrap_or(true);
            if !enabled {
                continue;
            }
            let _ = sync_from_windows_once(&app, &state, false);
        }
    });
}

pub fn record_notification(
    app: &AppHandle,
    state: &SharedState,
    title: impl Into<String>,
    source: impl Into<String>,
    body: impl Into<String>,
    category: impl Into<String>,
    icon: impl Into<String>,
    accent: impl Into<String>,
    dedupe_key: Option<&str>,
) {
    let enabled = state
        .0
        .runtime
        .lock()
        .map(|rt| rt.enable_notifications)
        .unwrap_or(true);
    if !enabled {
        return;
    }

    let snapshot = {
        let Ok(mut hub) = state.0.notifications.lock() else {
            return;
        };
        let item = hub.push(
            title.into(),
            source.into(),
            body.into(),
            category.into(),
            icon.into(),
            accent.into(),
            dedupe_key,
        );
        hub.snapshot(Some(item))
    };
    let _ = app.emit("notifications-sync", snapshot);
}
