// Run with the Window harness from host/windows/app/tests/fields.rs at dd85c26a94.
#[test]
fn deck_keeps_the_field_while_text_is_marked() {
    let app = include_str!(concat!(env!("DECK_PROOF"), "/app.contract"))
        .replace("input bind", "input testId=\"editor\" bind")
        .replace("header:", "header testId=\"title\":");
    let mut window = Window::open(&app);
    window.click("editor");
    let field = window.active().face.field;
    let top = |w: &Window| {
        let shown = w.display.host.presented().unwrap();
        let control = shown
            .controls
            .iter()
            .find(|c| c.node == field.node)
            .unwrap();
        control.rect.y
    };
    let bare = top(&window);
    let serial = window.draft().serial();
    window.deliver(window.display.targets().composition_start(field, serial));
    for (text, marked) in [
        ("にほ", true),
        ("にほん", true),
        ("日本", false),
        ("", false),
        ("🌱", false),
        ("🌱表", false),
        ("", false),
    ] {
        let end = window.draft().text().encode_utf16().count();
        let sent = window.draft().edit(0..end, text);
        window.deliver(window.display.targets().field_input(sent, marked));
        window.answer();
        assert_eq!(window.active().face.field, field);
        assert_eq!(window.node("editor"), field.node);
        assert_eq!(window.text("editor"), text);
        assert_eq!(window.draft().text(), text);
        assert_eq!(
            window.display.host.find("title").is_some(),
            !text.is_empty()
        );
        assert_eq!(top(&window) == bare, text.is_empty());
        eprintln!(
            "value={text:?} marked={marked} top={} bare={bare}",
            top(&window)
        );
    }
}

#[test]
fn deck_with_two_sections_replaces_the_field() {
    let app = include_str!(concat!(env!("DECK_PROOF"), "/duplicate.contract"))
        .replace("input bind", "input testId=\"editor\" bind");
    let mut window = Window::open(&app);
    window.click("editor");
    let field = window.active().face.field;
    let sent = window.append("a");
    window.give(sent);
    assert_ne!(window.node("editor"), field.node);
    assert!(window.shown().active.is_none());
}
