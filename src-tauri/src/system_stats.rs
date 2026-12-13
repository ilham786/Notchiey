use crate::state::SharedState;
use serde::Serialize;
use std::collections::VecDeque;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const HISTORY_LEN: usize = 28;

#[derive(Clone, Serialize, Debug, Default)]
pub struct SystemStatsPayload {
    pub cpu_pct: u32,
    pub mem_pct: u32,
    pub mem_used_gb: f64,
    pub mem_total_gb: f64,
    pub net_rx_bps: f64,
    pub net_tx_bps: f64,
    /// "wifi" | "lan" | "offline"
    pub net_kind: String,
    pub net_label: String,
    pub battery_pct: Option<u32>,
    pub battery_charging: bool,
    pub bt_on: bool,
    pub bt_connected: bool,
    pub bt_count: u32,
    pub bt_device: String,
    pub cpu_history: Vec<u32>,
    pub mem_history: Vec<u32>,
    pub rx_history: Vec<f64>,
    pub tx_history: Vec<f64>,
}

pub struct SystemStatsHistory {
    pub latest: SystemStatsPayload,
    cpu: VecDeque<u32>,
    mem: VecDeque<u32>,
    rx: VecDeque<f64>,
    tx: VecDeque<f64>,
}

impl Default for SystemStatsHistory {
    fn default() -> Self {
        Self {
            latest: SystemStatsPayload::default(),
            cpu: VecDeque::with_capacity(HISTORY_LEN),
            mem: VecDeque::with_capacity(HISTORY_LEN),
            rx: VecDeque::with_capacity(HISTORY_LEN),
            tx: VecDeque::with_capacity(HISTORY_LEN),
        }
    }
}

impl SystemStatsHistory {
    pub fn push_sample(&mut self, mut sample: SystemStatsPayload) -> SystemStatsPayload {
        if self.cpu.len() >= HISTORY_LEN {
            self.cpu.pop_front();
        }
        if self.mem.len() >= HISTORY_LEN {
            self.mem.pop_front();
        }
        if self.rx.len() >= HISTORY_LEN {
            self.rx.pop_front();
        }
        if self.tx.len() >= HISTORY_LEN {
            self.tx.pop_front();
        }

        self.cpu.push_back(sample.cpu_pct);
        self.mem.push_back(sample.mem_pct);
        self.rx.push_back(sample.net_rx_bps);
        self.tx.push_back(sample.net_tx_bps);

        sample.cpu_history = self.cpu.iter().copied().collect();
        sample.mem_history = self.mem.iter().copied().collect();
        sample.rx_history = self.rx.iter().copied().collect();
        sample.tx_history = self.tx.iter().copied().collect();

        self.latest = sample.clone();
        sample
    }
}

#[cfg(windows)]
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct FileTime {
    low: u32,
    high: u32,
}

#[cfg(windows)]
impl FileTime {
    fn as_u64(self) -> u64 {
        ((self.high as u64) << 32) | (self.low as u64)
    }
}

#[cfg(windows)]
#[repr(C)]
struct MemoryStatusEx {
    dw_length: u32,
    dw_memory_load: u32,
    ull_total_phys: u64,
    ull_avail_phys: u64,
    ull_total_page_file: u64,
    ull_avail_page_file: u64,
    ull_total_virtual: u64,
    ull_avail_virtual: u64,
    ull_avail_extended_virtual: u64,
}

#[cfg(windows)]
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct SystemPowerStatus {
    ac_line_status: u8,
    battery_flag: u8,
    battery_life_percent: u8,
    system_status_flag: u8,
    battery_life_time: u32,
    battery_full_life_time: u32,
}

#[cfg(windows)]
#[repr(C)]
#[derive(Clone, Copy)]
struct MibIfRow {
    wsz_name: [u16; 256],
    dw_index: u32,
    dw_type: u32,
    dw_mtu: u32,
    dw_speed: u32,
    dw_phys_addr_len: u32,
    b_phys_addr: [u8; 8],
    dw_admin_status: u32,
    dw_oper_status: u32,
    dw_last_change: u32,
    dw_in_octets: u32,
    dw_in_ucast_pkts: u32,
    dw_in_nucast_pkts: u32,
    dw_in_discards: u32,
    dw_in_errors: u32,
    dw_in_unknown_protos: u32,
    dw_out_octets: u32,
    dw_out_ucast_pkts: u32,
    dw_out_nucast_pkts: u32,
    dw_out_discards: u32,
    dw_out_errors: u32,
    dw_out_qlen: u32,
    dw_descr_len: u32,
    b_descr: [u8; 256],
}

#[cfg(windows)]
#[repr(C)]
struct BtFindRadioParams {
    dw_size: u32,
}

#[cfg(windows)]
#[repr(C)]
struct BtDeviceSearchParams {
    dw_size: u32,
    f_return_authenticated: i32,
    f_return_remembered: i32,
    f_return_unknown: i32,
    f_return_connected: i32,
    f_issue_inquiry: i32,
    c_timeout_multiplier: u8,
    h_radio: isize,
}

#[cfg(windows)]
#[repr(C)]
struct BtSystemTime {
    w: [u16; 8],
}

#[cfg(windows)]
#[repr(C)]
struct BtDeviceInfo {
    dw_size: u32,
    address: u64,
    ul_class_of_device: u32,
    f_connected: i32,
    f_remembered: i32,
    f_authenticated: i32,
    st_last_seen: BtSystemTime,
    st_last_used: BtSystemTime,
    sz_name: [u16; 248],
}

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn GetSystemTimes(
        lp_idle_time: *mut FileTime,
        lp_kernel_time: *mut FileTime,
        lp_user_time: *mut FileTime,
    ) -> i32;
    fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    fn GetSystemPowerStatus(lp_status: *mut SystemPowerStatus) -> i32;
    fn LoadLibraryW(lp_lib_file_name: *const u16) -> isize;
    fn GetProcAddress(h_module: isize, lp_proc_name: *const u8) -> *const std::ffi::c_void;
    fn CloseHandle(h_object: isize) -> i32;
}

#[cfg(windows)]
#[link(name = "wininet")]
extern "system" {
    fn InternetGetConnectedState(lpdw_flags: *mut u32, dw_reserved: u32) -> i32;
}

#[cfg(windows)]
struct NetApi {
    get_if_table: unsafe extern "system" fn(*mut u8, *mut u32, i32) -> u32,
    get_best_interface: unsafe extern "system" fn(u32, *mut u32) -> u32,
}

#[cfg(windows)]
unsafe fn load_net_api() -> Option<NetApi> {
    let dll: Vec<u16> = "iphlpapi.dll\0".encode_utf16().collect();
    let h = LoadLibraryW(dll.as_ptr());
    if h == 0 {
        return None;
    }
    let p1 = GetProcAddress(h, b"GetIfTable\0".as_ptr());
    let p2 = GetProcAddress(h, b"GetBestInterface\0".as_ptr());
    if p1.is_null() || p2.is_null() {
        return None;
    }
    Some(NetApi {
        get_if_table: std::mem::transmute(p1),
        get_best_interface: std::mem::transmute(p2),
    })
}

#[cfg(windows)]
struct BtApi {
    find_first_radio: unsafe extern "system" fn(*const BtFindRadioParams, *mut isize) -> isize,
    find_radio_close: unsafe extern "system" fn(isize) -> i32,
    find_first_device:
        unsafe extern "system" fn(*const BtDeviceSearchParams, *mut BtDeviceInfo) -> isize,
    find_next_device: unsafe extern "system" fn(isize, *mut BtDeviceInfo) -> i32,
    find_device_close: unsafe extern "system" fn(isize) -> i32,
}

#[cfg(windows)]
unsafe fn load_bt_api() -> Option<BtApi> {
    let dll: Vec<u16> = "bthprops.cpl\0".encode_utf16().collect();
    let h = LoadLibraryW(dll.as_ptr());
    if h == 0 {
        return None;
    }
    let p1 = GetProcAddress(h, b"BluetoothFindFirstRadio\0".as_ptr());
    let p2 = GetProcAddress(h, b"BluetoothFindRadioClose\0".as_ptr());
    let p3 = GetProcAddress(h, b"BluetoothFindFirstDevice\0".as_ptr());
    let p4 = GetProcAddress(h, b"BluetoothFindNextDevice\0".as_ptr());
    let p5 = GetProcAddress(h, b"BluetoothFindDeviceClose\0".as_ptr());
    if p1.is_null() || p2.is_null() || p3.is_null() || p4.is_null() || p5.is_null() {
        return None;
    }
    Some(BtApi {
        find_first_radio: std::mem::transmute(p1),
        find_radio_close: std::mem::transmute(p2),
        find_first_device: std::mem::transmute(p3),
        find_next_device: std::mem::transmute(p4),
        find_device_close: std::mem::transmute(p5),
    })
}

#[cfg(windows)]
unsafe fn query_bluetooth(api: &BtApi) -> (bool, u32, String) {
    let params = BtFindRadioParams {
        dw_size: std::mem::size_of::<BtFindRadioParams>() as u32,
    };
    let mut radio: isize = 0;
    let hfind = (api.find_first_radio)(&params, &mut radio);
    if hfind == 0 {
        return (false, 0, String::new());
    }
    let _ = (api.find_radio_close)(hfind);

    let mut count = 0u32;
    let mut last_name = String::new();
    let dparams = BtDeviceSearchParams {
        dw_size: std::mem::size_of::<BtDeviceSearchParams>() as u32,
        f_return_authenticated: 0,
        f_return_remembered: 0,
        f_return_unknown: 0,
        f_return_connected: 1,
        f_issue_inquiry: 0,
        c_timeout_multiplier: 0,
        h_radio: radio,
    };
    let mut info: BtDeviceInfo = std::mem::zeroed();
    info.dw_size = std::mem::size_of::<BtDeviceInfo>() as u32;
    let hdev = (api.find_first_device)(&dparams, &mut info);
    if hdev != 0 {
        loop {
            if info.f_connected != 0 {
                count += 1;
                let end = info
                    .sz_name
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(info.sz_name.len());
                let nm = String::from_utf16_lossy(&info.sz_name[..end])
                    .trim()
                    .to_string();
                if !nm.is_empty() {
                    last_name = nm;
                }
            }
            if (api.find_next_device)(hdev, &mut info) == 0 {
                break;
            }
        }
        let _ = (api.find_device_close)(hdev);
    }
    if radio != 0 {
        let _ = CloseHandle(radio);
    }
    (true, count, last_name)
}

#[cfg(windows)]
unsafe fn sample_network(api: Option<&NetApi>) -> (u32, u32, String, String) {
    const IF_TYPE_ETHERNET: u32 = 6;
    const IF_TYPE_WIFI: u32 = 71;
    const IF_TYPE_LOOPBACK: u32 = 24;
    const IF_OPER_STATUS_OPERATIONAL: u32 = 5;

    let mut flags: u32 = 0;
    let online = InternetGetConnectedState(&mut flags, 0) != 0;

    let Some(net) = api else {
        return (
            0,
            0,
            if online { "lan" } else { "offline" }.to_string(),
            if online { "Connected" } else { "Offline" }.to_string(),
        );
    };

    let mut best_idx: u32 = 0;
    // 8.8.8.8 in network byte order
    let has_best = (net.get_best_interface)(0x08080808u32, &mut best_idx) == 0;

    let mut size: u32 = 0;
    let _ = (net.get_if_table)(std::ptr::null_mut(), &mut size, 0);
    if size < 4 {
        return (
            0,
            0,
            if online { "lan" } else { "offline" }.to_string(),
            if online { "Connected" } else { "Offline" }.to_string(),
        );
    }

    let mut buf = vec![0u8; size as usize];
    if (net.get_if_table)(buf.as_mut_ptr(), &mut size, 0) != 0 {
        return (
            0,
            0,
            if online { "lan" } else { "offline" }.to_string(),
            if online { "Connected" } else { "Offline" }.to_string(),
        );
    }

    let num_entries = u32::from_ne_bytes([buf[0], buf[1], buf[2], buf[3]]) as usize;
    let row_size = std::mem::size_of::<MibIfRow>();
    let rows_ptr = buf.as_ptr().add(4) as *const MibIfRow;

    let mut total_rx = 0u32;
    let mut total_tx = 0u32;
    let mut best_kind: Option<(&'static str, &'static str)> = None;
    let mut fallback_kind: Option<(&'static str, &'static str)> = None;

    for i in 0..num_entries {
        if 4 + (i + 1) * row_size > buf.len() {
            break;
        }
        let row = &*rows_ptr.add(i);
        if row.dw_type == IF_TYPE_LOOPBACK {
            continue;
        }
        let is_up = row.dw_oper_status == IF_OPER_STATUS_OPERATIONAL;
        if is_up && (row.dw_type == IF_TYPE_ETHERNET || row.dw_type == IF_TYPE_WIFI) {
            total_rx = total_rx.wrapping_add(row.dw_in_octets);
            total_tx = total_tx.wrapping_add(row.dw_out_octets);

            let kind = if row.dw_type == IF_TYPE_WIFI {
                ("wifi", "Wi-Fi")
            } else {
                ("lan", "LAN")
            };
            if has_best && row.dw_index == best_idx {
                best_kind = Some(kind);
            } else if fallback_kind.is_none() {
                fallback_kind = Some(kind);
            }
        }
    }

    let (net_kind, net_label) = if !online && best_kind.is_none() && fallback_kind.is_none() {
        ("offline", "Offline")
    } else if let Some(k) = best_kind.or(fallback_kind) {
        k
    } else if online {
        ("lan", "Connected")
    } else {
        ("offline", "Offline")
    };

    (total_rx, total_tx, net_kind.to_string(), net_label.to_string())
}

pub fn spawn_stats_poller(app: AppHandle, state: SharedState) {
    std::thread::spawn(move || {
        #[cfg(windows)]
        unsafe {
            let net_api = load_net_api();
            let bt_api = load_bt_api();

            let mut prev_idle = FileTime::default();
            let mut prev_kernel = FileTime::default();
            let mut prev_user = FileTime::default();
            let _ = GetSystemTimes(&mut prev_idle, &mut prev_kernel, &mut prev_user);

            let (mut prev_rx, mut prev_tx, _, _) = sample_network(net_api.as_ref());
            let mut prev_ts = Instant::now();
            let mut tick: u32 = 0;
            let mut cached_bt = (false, 0u32, String::new());

            loop {
                std::thread::sleep(Duration::from_millis(1000));
                tick = tick.wrapping_add(1);

                let enabled = state
                    .0
                    .runtime
                    .lock()
                    .map(|rt| rt.enable_system_stats)
                    .unwrap_or(true);
                if !enabled {
                    continue;
                }

                // 1. CPU %
                let (mut cur_idle, mut cur_kernel, mut cur_user) =
                    (FileTime::default(), FileTime::default(), FileTime::default());
                let mut cpu_pct = 0u32;
                if GetSystemTimes(&mut cur_idle, &mut cur_kernel, &mut cur_user) != 0 {
                    let idle = cur_idle.as_u64().saturating_sub(prev_idle.as_u64());
                    let kernel = cur_kernel.as_u64().saturating_sub(prev_kernel.as_u64());
                    let user = cur_user.as_u64().saturating_sub(prev_user.as_u64());
                    let total = kernel.saturating_add(user);
                    if total > 0 {
                        let busy = total.saturating_sub(idle);
                        cpu_pct = (((busy as f64) / (total as f64)) * 100.0)
                            .round()
                            .clamp(0.0, 100.0) as u32;
                    }
                    prev_idle = cur_idle;
                    prev_kernel = cur_kernel;
                    prev_user = cur_user;
                }

                // 2. Memory % & GB
                let mut mem = MemoryStatusEx {
                    dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
                    dw_memory_load: 0,
                    ull_total_phys: 0,
                    ull_avail_phys: 0,
                    ull_total_page_file: 0,
                    ull_avail_page_file: 0,
                    ull_total_virtual: 0,
                    ull_avail_virtual: 0,
                    ull_avail_extended_virtual: 0,
                };
                let (mut mem_pct, mut mem_used_gb, mut mem_total_gb) = (0u32, 0.0, 0.0);
                if GlobalMemoryStatusEx(&mut mem) != 0 && mem.ull_total_phys > 0 {
                    let used = mem.ull_total_phys.saturating_sub(mem.ull_avail_phys);
                    const GB: f64 = 1024.0 * 1024.0 * 1024.0;
                    mem_pct = mem.dw_memory_load.min(100);
                    mem_used_gb = (used as f64) / GB;
                    mem_total_gb = (mem.ull_total_phys as f64) / GB;
                }

                // 3. Network RX/TX & LAN vs Wi-Fi
                let elapsed = prev_ts.elapsed().as_secs_f64().max(0.25);
                prev_ts = Instant::now();
                let (cur_rx, cur_tx, net_kind, net_label) = sample_network(net_api.as_ref());
                let rx_bps = (cur_rx.wrapping_sub(prev_rx) as f64) / elapsed;
                let tx_bps = (cur_tx.wrapping_sub(prev_tx) as f64) / elapsed;
                prev_rx = cur_rx;
                prev_tx = cur_tx;

                // 4. Battery
                let mut sps = SystemPowerStatus {
                    ac_line_status: 255,
                    battery_flag: 0,
                    battery_life_percent: 255,
                    ..Default::default()
                };
                let (battery_pct, battery_charging) = if GetSystemPowerStatus(&mut sps) != 0 {
                    let pct = if (sps.battery_flag & 128) == 0 && sps.battery_life_percent <= 100
                    {
                        Some(sps.battery_life_percent as u32)
                    } else {
                        None
                    };
                    (pct, sps.ac_line_status == 1)
                } else {
                    (None, false)
                };

                // 5. Bluetooth (defer first RPC scan past cold boot, then poll every 6s)
                if tick == 3 || (tick > 3 && tick % 6 == 0) {
                    if let Some(ref api) = bt_api {
                        cached_bt = query_bluetooth(api);
                    }
                }

                let sample = SystemStatsPayload {
                    cpu_pct,
                    mem_pct,
                    mem_used_gb,
                    mem_total_gb,
                    net_rx_bps: rx_bps,
                    net_tx_bps: tx_bps,
                    net_kind,
                    net_label,
                    battery_pct,
                    battery_charging,
                    bt_on: cached_bt.0,
                    bt_connected: cached_bt.1 > 0,
                    bt_count: cached_bt.1,
                    bt_device: cached_bt.2.clone(),
                    ..Default::default()
                };

                let payload = if let Ok(mut hist) = state.0.system_stats.lock() {
                    Some(hist.push_sample(sample))
                } else {
                    None
                };
                if let Some(p) = payload {
                    let _ = app.emit("system-stats", p);
                }
            }
        }
        #[cfg(not(windows))]
        let _ = (app, state);
    });
}
