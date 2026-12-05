mod resource_files;
use std::borrow::Cow;
use tauri::Manager;

/// F11 alterna lo schermo intero della finestra (5 dicembre 2026, richiesta dell'utente).
/// Il tasto lo intercetta lo script iniettato qui sotto: il gioco web non ne sa nulla.
const FULLSCREEN_SCRIPT: &str = r#"
window.addEventListener('keydown', function (event) {
  if (event.key !== 'F11') return;
  event.preventDefault();
  if (event.repeat) return;
  var internals = window.__TAURI_INTERNALS__;
  if (internals && internals.invoke) internals.invoke('toggle_fullscreen');
}, true);
"#;

#[tauri::command]
fn toggle_fullscreen(window: tauri::WebviewWindow) -> Result<(), String> {
    let fullscreen = window.is_fullscreen().map_err(|error| error.to_string())?;
    window.set_fullscreen(!fullscreen).map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![toggle_fullscreen])
        .setup(|app| {
            let resources = app.path().resource_dir()?.join("assets");
            let config = app.config().app.windows.first().expect("main window configuration");
            tauri::WebviewWindowBuilder::from_config(app, config)?
                .initialization_script(FULLSCREEN_SCRIPT)
                .on_web_resource_request(move |request, response| {
                    // Only the app's own Tauri protocol reaches this callback;
                    // network URLs and the development server are untouched.
                    if request.method() != "GET" && request.method() != "HEAD" { return; }
                    let range = request.headers().get("range").and_then(|value| value.to_str().ok());
                    if let Some(file) = resource_files::read_resource(&resources, request.uri().path(), range, request.method() == "HEAD") {
                        let mut replacement = tauri::http::Response::builder()
                            .status(if file.partial { 206 } else { 200 })
                            .header("Content-Type", file.mime)
                            .header("X-Content-Type-Options", "nosniff")
                            .header("Accept-Ranges", "bytes")
                            .header("Cache-Control", "no-cache");
                        if file.partial { replacement = replacement.header("Content-Range", format!("bytes {}-{}/{}", file.start, file.end, file.size)); }
                        replacement = replacement.header("Content-Length", if file.size == 0 { 0 } else { file.end - file.start + 1 });
                        if let Ok(built) = replacement.body(Cow::Owned(file.bytes)) { *response = built; }
                    }
                }).build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
