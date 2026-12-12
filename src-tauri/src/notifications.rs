use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

const MAX_NOTIFICATIONS: usize = 60;
const COALESCE_WINDOW_MS: u64 = 4_000;

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct NotificationItem {
    pub id: u64,
    pub title: String,
    pub source: String,
    pub body: String,
    /// "apps" | "system" | "network"
    pub category: String,
    /// "bell" | "clip" | "network" | "usb" | "battery" | "bt" | "audio" | "bright" | "kb" | "timer" | "water" | "calendar" | "shelf"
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
}

pub struct NotificationHub {
    next_id: u64,
    pub items: Vec<NotificationItem>,
    /// Key -> (id, last_timestamp_ms) for coalescing rapid repeated events (e.g. volume/brightness ticks)
    coalesce: HashMap<String, (u64, u64)>,
}

impl Default for NotificationHub {
    fn default() -> Self {
        Self {
            next_id: 1,
            items: Vec::new(),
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
        if self.items.len() > MAX_NOTIFICATIONS {
            self.items.truncate(MAX_NOTIFICATIONS);
        }

        if let Some(key) = dedupe_key {
            self.coalesce.insert(key.to_string(), (id, ts));
        }

        item
    }

    pub fn dismiss(&mut self, id: u64) -> bool {
        let before = self.items.len();
        self.items.retain(|n| n.id != id);
        self.items.len() != before
    }

    pub fn clear(&mut self, category: Option<&str>) -> bool {
        let before = self.items.len();
        match category.map(|c| c.trim().to_ascii_lowercase()) {
            None => self.items.clear(),
            Some(ref c) if c.is_empty() || c == "all" => self.items.clear(),
            Some(c) => {
                let norm = normalize_category(&c);
                self.items.retain(|n| n.category != norm);
            }
        }
        self.items.len() != before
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

pub fn emit_sync(app: &AppHandle, hub: &NotificationHub, latest: Option<NotificationItem>) {
    let _ = app.emit("notifications-sync", hub.snapshot(latest));
}

pub fn record_notification(
    app: &AppHandle,
    state: &crate::state::SharedState,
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
