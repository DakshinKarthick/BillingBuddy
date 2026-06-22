mod config;

use std::ffi::OsString;
use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::{Manager, RunEvent};

/// Holds the spawned Spring Boot backend so we can stop it when the app exits.
struct BackendChild(Mutex<Option<Child>>);

/// Launch the bundled Spring Boot backend (the "sidecar"), wiring the user's saved
/// DB config in as Spring env vars. The JAR (and optionally a trimmed JRE) ship
/// inside the app as Tauri resources. Only used in bundled/release builds — in dev
/// you run the backend yourself with `mvnw spring-boot:run`.
fn spawn_backend(app: &tauri::AppHandle) -> Result<Child, String> {
    let resource_dir = app.path().resource_dir().map_err(|e| e.to_string())?;
    let jar = resource_dir.join("backend").join("billingbuddy.jar");
    if !jar.exists() {
        return Err(format!("backend jar not found at {}", jar.display()));
    }

    // Prefer a JRE bundled alongside the jar (resources/runtime); else use `java` on PATH.
    let bundled_java = resource_dir.join("runtime").join("bin").join("java.exe");
    let java: OsString = if bundled_java.exists() {
        bundled_java.into_os_string()
    } else {
        OsString::from("java")
    };

    let cfg = config::load(app);
    let mut cmd = Command::new(java);
    cmd.arg("-jar").arg(&jar);
    cmd.env(
        "SPRING_DATASOURCE_URL",
        format!("jdbc:postgresql://{}:{}/{}", cfg.db_host, cfg.db_port, cfg.db_name),
    );
    cmd.env("SPRING_DATASOURCE_USERNAME", &cfg.db_user);
    cmd.env("SPRING_DATASOURCE_PASSWORD", &cfg.db_password);
    cmd.env("SERVER_PORT", "8080");
    cmd.spawn().map_err(|e| format!("failed to start backend: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(BackendChild(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            config::get_app_config,
            config::save_app_config,
            config::test_db_connection
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                // Dev: just enable logging; the backend runs separately via mvnw.
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            } else {
                // Bundled: only run a local backend if THIS PC is the server (its API URL
                // points at localhost). Cashier PCs point at the server's IP and skip this —
                // they're thin clients (no Java, no Postgres needed locally).
                let cfg = config::load(app.handle());
                let is_server = cfg.api_base_url.contains("localhost")
                    || cfg.api_base_url.contains("127.0.0.1");
                if is_server {
                    match spawn_backend(app.handle()) {
                        Ok(child) => {
                            *app.state::<BackendChild>().0.lock().unwrap() = Some(child);
                        }
                        Err(e) => log::error!("could not start backend sidecar: {e}"),
                    }
                } else {
                    log::info!("client mode: using remote backend at {}", cfg.api_base_url);
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        // Kill the backend we spawned so it doesn't outlive the window.
        if let RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<BackendChild>() {
                if let Some(child) = state.0.lock().unwrap().as_mut() {
                    let _ = child.kill();
                }
            }
        }
    });
}
