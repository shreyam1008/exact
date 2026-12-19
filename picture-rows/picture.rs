//! Build picture.contract for Linux and pass the plan to this release example.
//! The example uses generated, decoded pixels. Only the key and host frame are timed.
use exact_linux::{Host, Picture};
use exact_plan::Plan;
use std::cell::Cell;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::rc::Rc;
use std::time::Instant;

fn image(width: u32, height: u32, step: u32) -> Picture {
    Picture {
        width,
        height,
        pixels: (0..width * height)
            .map(|i| (i + step).wrapping_mul(0x11223300) | 0xff)
            .collect(),
    }
}

fn main() -> Result<(), String> {
    let path = std::env::args_os().nth(1).expect("picture.plan");
    let plan = Plan::decode(&std::fs::read(path).unwrap()).unwrap();
    let mut host = Host::boot(plan, "/", (), (), (960, 660))?;
    let map = image(768, 384, 0);
    let centre = map.pixels[192 * 768 + 384].rotate_right(8);
    let mut map = Some(map);
    let next = Rc::new(Cell::new(None));
    let pending = next.clone();
    host.pictures_with(Box::new(move |name| match name {
        "assets/map.png" => map.take(),
        "assets/walk.png" => pending.take(),
        _ => panic!("unknown image"),
    }));
    host.frame()?;
    let field = host.find("log").unwrap();
    host.set_focus(Some(field));
    let mut text = "North bank. ".repeat(56);
    host.enter(field, text.clone())?;
    host.frame()?;
    let mut times = vec![];
    let mut hash = DefaultHasher::new();
    for step in 1..=66 {
        let picture = image(384, 192, step);
        let first = picture.pixels[0].rotate_right(8);
        next.set(Some(picture));
        let start = Instant::now();
        host.key_down(30, false)?;
        host.key_up(30);
        let frame = host.frame()?;
        let elapsed = start.elapsed();
        assert_eq!(frame.pixels[384 * 960], first);
        assert_ne!(frame.pixels[0], 0xff000000);
        assert_eq!(frame.pixels[192 * 960 + 384], centre);
        frame.pixels.hash(&mut hash);
        text.push('a');
        assert_eq!(host.field_text(field), text);
        assert!(!host.stale());
        if step > 6 {
            times.push(elapsed.as_nanos());
        }
    }
    times.sort_unstable();
    println!(
        "median {} ns, p95 {} ns, hash {:016x}",
        times[29],
        times[56],
        hash.finish()
    );
    Ok(())
}
