use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use tauri::Manager;
use tauri_plugin_log::{Target, TargetKind};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppEnvironmentInfo {
    platform: String,
    data_dir: String,
    log_dir: String,
}

fn ensure_app_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Failed to resolve app_local_data_dir: {e}"))?;
    if !dir.exists() {
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create app_local_data_dir: {e}"))?;
    }
    Ok(dir)
}

#[tauri::command]
fn load_workspace(app: tauri::AppHandle) -> Result<String, String> {
    let mut path = ensure_app_data_dir(&app)?;
    path.push("workspace_config.json");
    if path.exists() {
        fs::read_to_string(&path).map_err(|e| format!("Failed to read workspace_config.json: {e}"))
    } else {
        Ok(String::new())
    }
}

#[tauri::command]
fn save_workspace(app: tauri::AppHandle, data: String) -> Result<(), String> {
    let mut path = ensure_app_data_dir(&app)?;
    path.push("workspace_config.json");
    fs::write(&path, data).map_err(|e| format!("Failed to write workspace_config.json: {e}"))
}

#[tauri::command]
fn get_app_environment(app: tauri::AppHandle) -> Result<AppEnvironmentInfo, String> {
    let data_dir = ensure_app_data_dir(&app)?;
    let log_dir = app
        .path()
        .app_log_dir()
        .map_err(|e| format!("Failed to resolve app_log_dir: {e}"))?;

    Ok(AppEnvironmentInfo {
        platform: std::env::consts::OS.to_string(),
        data_dir: data_dir.to_string_lossy().into_owned(),
        log_dir: log_dir.to_string_lossy().into_owned(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(tauri_plugin_log::log::LevelFilter::Info)
                .targets([
                    Target::new(TargetKind::Stdout),
                    Target::new(TargetKind::LogDir {
                        file_name: Some("work-efficiency".into()),
                    }),
                    Target::new(TargetKind::Webview),
                ])
                .build(),
        )
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            load_workspace,
            save_workspace,
            get_app_environment
        ])
        .run(tauri::generate_context!())
        .expect("error while running Work Efficiency application");
}
