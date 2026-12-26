use gtk4::{glib, prelude::*, TextView, Window};
use std::{cell::Cell, rc::Rc, time::Instant};

mod markdown;
mod native;

fn idle() {
    let context = glib::MainContext::default();
    let done = Rc::new(Cell::new(false));
    let flag = done.clone();
    glib::idle_add_local_once(move || flag.set(true));
    while !done.get() {
        context.iteration(true);
    }
}

pub fn run() {
    let view = TextView::builder()
        .wrap_mode(gtk4::WrapMode::WordChar)
        .build();
    let column = gtk4::Box::new(gtk4::Orientation::Vertical, 0);
    let other = gtk4::Button::with_label("Other");
    column.append(&other);
    let scroll = gtk4::ScrolledWindow::builder()
        .vexpand(true)
        .child(&view)
        .build();
    column.append(&scroll);
    let window = Window::builder()
        .child(&column)
        .default_width(720)
        .default_height(540)
        .build();
    window.present();
    view.grab_focus();
    while !view.has_focus() {
        glib::MainContext::default().iteration(true);
    }
    let mut editor = markdown::Editor::new(&view);
    let b = view.buffer();
    let apply = Rc::new(Cell::new(0));
    let remove = Rc::new(Cell::new(0));
    let count = apply.clone();
    b.connect_apply_tag(move |_, _, _, _| count.set(count.get() + 1));
    let count = remove.clone();
    b.connect_remove_tag(move |_, _, _, _| count.set(count.get() + 1));
    let verify = |s: &str| assert_eq!(b.text(&b.start_iter(), &b.end_iter(), true), s);
    let pos = |i| b.iter_at_offset(i);
    for spec in std::env::args().skip(1) {
        if spec == "parity" {
            let mut cases = 0;
            for s in [
                "# 🌎 Trip\n**Train** and `ferry`",
                "- [x] **午**\r\n- [ ] *later*\r\n\r\n終",
                "```\n🌿\n\n**b**\n```\n\n> an [item](url)\n",
                "A | B\n---|---\n**a** | _b_\n\n---\n",
                "a🦀\u{301} *c*\njoined\n\n\n🪁\n**d**",
                "![title](file)\n\n> quote\n> *quoted*\n\n**bold**",
                "before[^a]\n\n[^a]: after\n",
                "a\r***\r\n# one\r\n\n🌒 **β**\n",
            ] {
                editor.show(&view, true, s);
                idle();
                let offsets: Vec<u32> = std::iter::once(0)
                    .chain(s.chars().scan(0, |n, c| {
                        *n += c.len_utf16() as u32;
                        Some(*n)
                    }))
                    .collect();
                let check = |selection: Option<(i32, i32)>| {
                    verify(s);
                    let reveal = selection.map(|(i, j)| {
                        exact_markdown::Range::new(
                            offsets[i.min(j) as usize],
                            offsets[i.max(j) as usize],
                        )
                    });
                    let style = exact_markdown::style(s, reveal);
                    for (i, &off) in offsets[..offsets.len() - 1].iter().enumerate() {
                        let tags = pos(i as i32).tags();
                        let has =
                            |name: &str| tags.iter().any(|t| t.name().as_deref() == Some(name));
                        let covered = |r: exact_markdown::Range| r.start <= off && off < r.end;
                        assert_eq!(
                            has("hidden"),
                            style.hidden.iter().any(|&r| covered(r)),
                            "{s:?} at {i}, {selection:?}"
                        );
                        for (name, bit) in [
                            ("marker", exact_markdown::MARKER),
                            ("bold", exact_markdown::BOLD),
                            ("italic", exact_markdown::ITALIC),
                        ] {
                            assert_eq!(
                                has(name),
                                style
                                    .spans
                                    .iter()
                                    .any(|sp| covered(sp.range) && sp.style & bit != 0),
                                "{name} {s:?} at {i}, {selection:?}"
                            );
                        }
                    }
                };
                let positions = (0..=b.char_count()).filter(|&i| pos(i).is_cursor_position());
                for i in positions.clone() {
                    for j in positions.clone().chain(positions.clone().rev()) {
                        b.select_range(&pos(i), &pos(j));
                        idle();
                        check(Some((i, j)));
                        cases += 1;
                    }
                }
                other.grab_focus();
                idle();
                assert!(!view.has_focus());
                check(None);
                view.grab_focus();
                idle();
                check(Some((b.char_count(), 0)));
                b.set_text(s);
                b.place_cursor(&pos(2));
                idle();
                check(Some((2, 2)));
                b.insert_at_cursor("x");
                idle();
                assert!(b.can_undo());
                b.undo();
                idle();
                check(Some((b.cursor_position(), b.cursor_position())));
                editor.show(&view, false, s);
                idle();
                assert!(pos(1).tags().is_empty());
                editor.show(&view, true, s);
                idle();
                check(Some((b.cursor_position(), b.cursor_position())));
                view.set_editable(false);
                editor.show(&view, true, s);
                idle();
                verify(&exact_markdown::spoken(&exact_markdown::pieces(s)));
                view.set_editable(true);
                editor.show(&view, true, s);
                idle();
                check(Some((b.cursor_position(), b.cursor_position())));
            }
            println!("verified {cases} selections");
            continue;
        }
        let (case, n) = spec.split_once(':').unwrap();
        let n: usize = n.parse().unwrap();
        let unit = match case {
            "lines" => "**gate**\n",
            "cross" | "blocks" => "**gate**\n\n",
            "unicode" => "**🌿café** ",
            "plain" => "the gate ",
            _ => "**gate** ",
        };
        let s = unit.repeat(n);
        let at = unit.chars().count() as i32 * (n / 2) as i32 + 3;
        editor.show(&view, true, &s);
        b.place_cursor(&pos(at));
        idle();
        verify(&s);
        for i in 0..11 {
            let end = if i % 2 == 0 {
                at + if case == "cross" { 10 } else { 1 }
            } else {
                at
            };
            let to = pos(end);
            apply.set(0);
            remove.set(0);
            let start = Instant::now();
            if case == "select" {
                b.select_range(&to, &pos(at));
            } else if case == "type" {
                b.insert_at_cursor("x");
            } else {
                b.place_cursor(&to);
            }
            idle();
            let dt = start.elapsed().as_nanos();
            if i >= 2 {
                println!("{case},{n},{i},{dt},{},{}", apply.get(), remove.get());
            }
            if case == "type" {
                b.undo();
                idle();
                assert_eq!(b.cursor_position(), at);
            } else {
                assert_eq!(b.cursor_position(), end);
            }
            verify(&s);
            assert!(view.has_focus());
        }
    }
    window.close();
}
