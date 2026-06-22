//! Persistent app/infrastructure configuration owned by the Tauri (Rust) layer.
//!
//! Why this lives here and not in the database / a Settings page:
//! the DB connection is *bootstrap* config — you need it to reach the database,
//! so it can't be stored *in* the database. It's written to a JSON file in the OS
//! per-user app-config dir (e.g. %APPDATA%/com.dakshin.billingbuddy/app-config.json),
//! which survives app restarts and reinstalls/updates. When the Spring Boot backend
//! is bundled as a sidecar (Phase 2), these values are passed to it as
//! SPRING_DATASOURCE_* env vars at launch.

use serde::{Deserialize, Serialize};
use std::fs;
use std::net::{TcpStream, ToSocketAddrs};
use std::path::PathBuf;
use std::time::Duration;
use tauri::Manager;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct AppConfig {
    /// Where the desktop app reaches the backend API (used by the bundled build).
    pub api_base_url: String,
    pub db_host: String,
    pub db_port: u16,
    pub db_name: String,
    pub db_user: String,
    pub db_password: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            api_base_url: "http://localhost:8080".to_string(),
            db_host: "localhost".to_string(),
            db_port: 5432,
            db_name: "billingbuddy".to_string(),
            db_user: "postgres".to_string(),
            db_password: String::new(),
        }
    }
}

fn config_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("app-config.json"))
}

/// Read the saved config, falling back to defaults (used by the backend launcher too).
pub fn load(app: &tauri::AppHandle) -> AppConfig {
    config_file(app)
        .ok()
        .filter(|p| p.exists())
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

/// Read the saved config, or sensible defaults on first run.
#[tauri::command]
pub fn get_app_config(app: tauri::AppHandle) -> Result<AppConfig, String> {
    Ok(load(&app))
}

/// Persist the config to the per-user app-config dir. Returns the file path.
#[tauri::command]
pub fn save_app_config(app: tauri::AppHandle, config: AppConfig) -> Result<String, String> {
    let path = config_file(&app)?;
    let text = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    fs::write(&path, text).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

/// Quick TCP reachability check of the DB host:port (validates host/port/firewall;
/// full credential validation happens when the backend actually connects).
#[tauri::command]
pub fn test_db_connection(config: AppConfig) -> Result<String, String> {
    let addr = (config.db_host.as_str(), config.db_port)
        .to_socket_addrs()
        .map_err(|e| format!("Cannot resolve host '{}': {e}", config.db_host))?
        .next()
        .ok_or_else(|| format!("Host '{}' did not resolve to an address", config.db_host))?;
    TcpStream::connect_timeout(&addr, Duration::from_secs(3))
        .map(|_| format!("{}:{} is reachable and accepting connections", config.db_host, config.db_port))
        .map_err(|e| format!("Not reachable at {}:{} — {e}", config.db_host, config.db_port))
}
