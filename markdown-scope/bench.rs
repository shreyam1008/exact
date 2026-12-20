//! Measure public Exact Markdown calls, including offsets and dropping each result.
use exact_markdown::{Command, Range, edit, selection, wire};
use std::{env, fs, hint::black_box};

#[cfg(counts)]
mod allocations;

#[cfg(counts)]
fn bench<F: Fn() -> T, T>(name: &str, bytes: usize, f: F) {
    let (_, calls, requested, _) = allocations::measure(f);
    println!("{name},{bytes},{calls},{requested}");
}

#[cfg(not(counts))]
fn bench<F: Fn() -> T, T>(name: &str, bytes: usize, f: F) {
    let mut times = Vec::new();
    for i in 0..66 {
        let start = std::time::Instant::now();
        drop(black_box(f()));
        if i >= 6 {
            times.push(start.elapsed().as_nanos());
        }
    }
    times.sort_unstable();
    println!(
        "{name},{bytes},{},{}",
        (times[29] + times[30]) / 2,
        times[56]
    );
}

fn run(label: &str, source: &str, at: u32) {
    let range = Range::caret(at);
    let choose = || selection(black_box(source), black_box(range));
    let enter = || edit(black_box(source), black_box(range), Command::Newline);
    let bold = || edit(black_box(source), black_box(range), Command::Bold);
    let state = choose();
    let result = enter();
    assert!(!result.replacements.is_empty());
    if label.starts_with("list") {
        assert_eq!(state.formats, "bold");
        assert_eq!(result.selection, Range::caret(at + 1));
        assert_eq!(result.replacements, [(range, "\n".to_string())]);
        assert_eq!(bold().replacements.len(), 2);
    }
    bench(&format!("{label}-select"), source.len(), choose);
    bench(&format!("{label}-enter"), source.len(), enter);
    bench(&format!("{label}-bold"), source.len(), bold);
    if !label.starts_with("list") || label == "list2048" {
        bench(&format!("{label}-wire"), source.len(), || {
            wire::edit(black_box(source), range, "bold", "")
        });
    }
}

fn main() {
    for n in [1, 128, 2048, 8192, 16384] {
        let part = "- [ ] Check **water** level.\n\n".repeat(n);
        let note = format!("{part}Meter: **clear** today.\n\n{part}");
        run(&format!("list{n}"), &note, part.len() as u32 + 10);
    }
    for (label, unit) in [
        ("dense", "- [ ] Check level\n"),
        ("continuous", "- [ ] River gauge\n- [ ] Check gate\n"),
        ("code", "- Report `depth` and ~~date~~.\n\n"),
        ("ticks", "`x`\n\n"),
        ("fence", "~~~\ncode\n\nmore\n~~~\n\n"),
        ("crlf", "Meter: **clear** today.\r\n\r\n"),
        ("mixed", "- [x] Café 🌊 水\n\n"),
        (
            "prose",
            "The west inlet was clear at the start of the walk. ",
        ),
    ] {
        let part = unit.repeat(2048);
        let gap = match label {
            "continuous" => "\n",
            "prose" => " ",
            _ => "\n\n",
        };
        let note = format!("{part}Meter: **clear** today.{gap}{part}");
        run(label, &note, part.encode_utf16().count() as u32 + 10);
    }
    for path in env::args().skip(1) {
        let text = fs::read_to_string(&path).unwrap();
        let n = text.encode_utf16().count() as u32;
        for (position, offset) in [("start", 0), ("middle", n / 2), ("end", n)] {
            run(&format!("{path}-{position}"), &text, offset);
        }
    }
}
