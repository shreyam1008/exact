//! Time the wheel event through presentation. Hash the pixels after the timer.
use exact_linux::Host;
use exact_plan::Plan;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::time::Instant;

fn main() -> Result<(), String> {
    let mut args = std::env::args().skip(1);
    let plan = std::fs::read(args.next().unwrap()).unwrap();
    let shape = args.next().unwrap();
    let size: usize = args.next().unwrap().parse().unwrap();
    let unit = match shape.as_str() {
        "lf" => "Site A at marker 5. Water fine.\n",
        "flow" => "Site A at marker 5. Water fine. ",
        "word" => "abcdefghij",
        "unicode" => "🌊 Café e\u{301} दाल 川 👩🏽‍🏫\r\n",
        _ => panic!("unknown input"),
    };
    let note = unit.repeat(size / unit.len());
    let mut h: Host = Host::boot(Plan::decode(&plan).unwrap(), "/", (), (), (393, 754))?;
    h.frame()?;
    h.enter(h.find("editor").unwrap(), note.clone())?;
    h.frame()?;
    let t = Instant::now();
    h.press(h.find("mode").unwrap())?;
    h.frame()?;
    let open = t.elapsed().as_nanos();
    assert_eq!(h.root_string("draft"), Some(note.as_str()));
    assert!(h.find("reader").is_some());
    let scroll = |h: &Host| {
        let port = h.presented().unwrap().scrollers[0];
        (port.offset as i32, port.content as i32 - port.port.h)
    };
    let (start, max) = scroll(&h);
    assert_eq!(start, 0);
    assert!(max > 80, "{max}");
    let mut offset = 0;
    for (band, origin) in [("first", 0), ("middle", max / 2), ("last", max)] {
        h.wheel(160., 220., (origin - offset) as f32)?;
        h.frame()?;
        assert_eq!(scroll(&h), (origin, max));
        let mut expected = [0; 2];
        for i in 0..36 {
            let delta = if (i % 2 == 0) == (band == "last") {
                -37
            } else {
                37
            };
            let t = Instant::now();
            h.wheel(160., 220., delta as f32)?;
            let image = h.frame()?;
            let ns = t.elapsed().as_nanos();
            let mut digest = DefaultHasher::new();
            image.pixels.hash(&mut digest);
            let pixels = digest.finish();
            if i < 2 {
                expected[i] = pixels;
            }
            assert_eq!(pixels, expected[i % 2]);
            assert!(!h.stale());
            offset = origin + if i % 2 == 0 { delta } else { 0 };
            assert_eq!(scroll(&h), (offset, max));
            if i >= 6 {
                println!(
                    "{shape},{},{band},{i},{open},{ns},{offset},{max},{pixels:016x}",
                    note.len()
                );
            }
        }
        assert_ne!(expected[0], expected[1]);
    }
    h.press(h.find("mode").unwrap())?;
    h.frame()?;
    assert_eq!(h.field_text(h.find("editor").unwrap()), note);
    Ok(())
}
