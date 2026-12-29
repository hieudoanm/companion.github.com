use github_companion_rune::state::State;
use github_companion_rune::{theme, view};
use rune::{App, AppSpec, Cx, El};

fn poll(state: &mut State, _time: f64, tx: &mut rune::Tx) -> bool {
    state.poll(tx)
}

fn view_fn(state: &State, cx: &mut Cx<State>) -> El {
    let kit = theme::github_kit(state.theme.effective(cx.system_dark()));
    view::view(state, &kit)
}

fn main() {
    let spec = AppSpec {
        poll: Some(poll),
        min_size: Some((980.0, 640.0)),
        ..AppSpec::without_init("GitHub Companion", (1240.0, 800.0), view_fn)
    };
    let app = App::new(spec);
    let handle = app.handle();
    let init_handle = handle.clone();
    app.init(move || State::new(init_handle))
        .on_ready(move |_| {
            handle.update(|state, tx| {
                tx.instant();
                if !state.token_text().is_empty() {
                    github_companion_rune::api::connect(state);
                }
            });
        })
        .run();
}
