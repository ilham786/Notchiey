use crate::config::ShortcutItem;
use crate::state::SharedState;
use crate::window_manager::show_control_center_safe;
use tauri::AppHandle;

#[cfg(windows)]
use crate::config::wide;
#[cfg(windows)]
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::HWND,
        UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
    },
};

#[cfg(windows)]
fn shell_exec(op: &str, target: &str, params: Option<&str>) -> bool {
    unsafe {
        let op_w = wide(op);
        let target_w = wide(target);
        let params_w = params.map(wide);
        let params_ptr = params_w
            .as_ref()
            .map(|v| PCWSTR(v.as_ptr()))
            .unwrap_or(PCWSTR::null());

        let hinst = ShellExecuteW(
            HWND::default(),
            PCWSTR(op_w.as_ptr()),
            PCWSTR(target_w.as_ptr()),
            params_ptr,
            PCWSTR::null(),
            SW_SHOWNORMAL,
        );
        (hinst.0 as isize) > 32
    }
}

pub fn default_shortcuts() -> Vec<ShortcutItem> {
    let defs = [
        ("youtube", "YouTube", "url", "https://www.youtube.com", "youtube"),
        ("ytmusic", "YT Music", "url", "https://music.youtube.com", "ytmusic"),
        ("spotify", "Spotify", "app", "spotify:", "spotify"),
        ("gmail", "Gmail", "url", "https://mail.google.com", "gmail"),
        ("calendar", "Calendar", "url", "https://calendar.google.com", "calendar"),
        ("github", "GitHub", "url", "https://github.com", "github"),
        ("explorer", "Explorer", "action", "explorer", "explorer"),
        ("downloads", "Downloads", "action", "downloads", "downloads"),
        ("terminal", "Terminal", "action", "terminal", "terminal"),
        ("snip", "Screen snip", "action", "snip", "snip"),
        ("sound", "Sound", "action", "sound_settings", "sound"),
        ("settings", "Settings", "action", "control_center", "settings"),
    ];
    defs.into_iter()
        .map(|(id, label, kind, target, icon)| ShortcutItem {
            id: id.to_string(),
            label: label.to_string(),
            kind: kind.to_string(),
            target: target.to_string(),
            icon: icon.to_string(),
        })
        .collect()
}

pub fn execute_shortcut(app: &AppHandle, state: &SharedState, kind: &str, target: &str) {
    let trimmed = target.trim();
    if trimmed.is_empty() {
        return;
    }

    match kind {
        "action" => match trimmed {
            "control_center" => show_control_center_safe(app, state),
            "explorer" => {
                #[cfg(windows)]
                {
                    let _ = shell_exec("open", "explorer.exe", None);
                }
            }
            "downloads" => {
                let dl = std::env::var("USERPROFILE")
                    .map(|u| std::path::PathBuf::from(u).join("Downloads"))
                    .unwrap_or_else(|_| std::path::PathBuf::from("C:\\"));
                #[cfg(windows)]
                {
                    let _ = shell_exec("open", &dl.to_string_lossy(), None);
                }
                #[cfg(not(windows))]
                let _ = dl;
            }
            "terminal" => {
                #[cfg(windows)]
                {
                    if !shell_exec("open", "wt.exe", None) {
                        let _ = shell_exec("open", "powershell.exe", None);
                    }
                }
            }
            "snip" => {
                #[cfg(windows)]
                {
                    std::thread::spawn(|| {
                        std::thread::sleep(std::time::Duration::from_millis(120));
                        let _ = shell_exec("open", "ms-screenclip:", None);
                    });
                }
            }
            "sound_settings" => {
                #[cfg(windows)]
                {
                    let _ = shell_exec("open", "ms-settings:sound", None);
                }
            }
            _ => {
                #[cfg(windows)]
                {
                    let _ = shell_exec("open", trimmed, None);
                }
            }
        },
        "app" => {
            #[cfg(windows)]
            {
                let ok = shell_exec("open", trimmed, None);
                if !ok && trimmed.eq_ignore_ascii_case("spotify:") {
                    let _ = shell_exec("open", "https://open.spotify.com", None);
                }
            }
        }
        "folder" | "url" => {
            #[cfg(windows)]
            {
                let _ = shell_exec("open", trimmed, None);
            }
        }
        _ => {
            #[cfg(windows)]
            {
                let _ = shell_exec("open", trimmed, None);
            }
        }
    }
}
