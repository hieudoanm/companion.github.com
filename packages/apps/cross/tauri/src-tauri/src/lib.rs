use tauri::{AppHandle, Builder, Context, RunEvent, Runtime};

/// Applies application-specific configuration to a Tauri builder.
///
/// The shell currently uses Tauri's defaults, but keeping configuration behind
/// this seam lets unit tests exercise the exact application construction path
/// with Tauri's mock runtime instead of starting a desktop event loop.
pub fn configure_builder<R: Runtime>(builder: Builder<R>) -> Builder<R> {
    builder
}

/// Builds the application without consuming it in an event loop.
pub fn build_app<R: Runtime>(
    builder: Builder<R>,
    context: Context<R>,
) -> tauri::Result<tauri::App<R>> {
    configure_builder(builder).build(context)
}

/// Handles application lifecycle events. The default shell has no custom
/// lifecycle behavior yet, but routing events through a named function keeps
/// that behavior unit-testable as it grows.
pub fn handle_run_event<R: Runtime>(_app: &AppHandle<R>, _event: RunEvent) {}

// The desktop entry point starts a platform event loop and cannot return in a
// unit test. Keep it out of cfg(test) coverage builds; the construction and
// lifecycle pieces it delegates to remain tested above.
#[cfg(not(test))]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = build_app(tauri::Builder::default(), tauri::generate_context!())
        .expect("error while building tauri application");
    app.run(handle_run_event);
}

#[cfg(test)]
mod tests {
    use super::{build_app, configure_builder, handle_run_event};
    use tauri::{
        RunEvent,
        test::{mock_builder, mock_context, noop_assets},
    };

    #[test]
    fn configure_builder_preserves_the_mock_builder() {
        let builder = configure_builder(mock_builder());
        let app = builder
            .build(mock_context(noop_assets()))
            .expect("mock app should build");
        assert_eq!(app.package_info().name, "test");
    }

    #[test]
    fn build_app_constructs_an_application_with_mock_context() {
        let app =
            build_app(mock_builder(), mock_context(noop_assets())).expect("mock app should build");
        assert_eq!(app.package_info().version.to_string(), "0.1.0");
        assert_eq!(app.package_info().description, "Tauri test");
    }
    #[test]
    fn run_event_handler_accepts_lifecycle_events() {
        let app =
            build_app(mock_builder(), mock_context(noop_assets())).expect("mock app should build");
        handle_run_event(app.handle(), RunEvent::Ready);
        handle_run_event(app.handle(), RunEvent::Resumed);
        handle_run_event(app.handle(), RunEvent::MainEventsCleared);
    }
}
