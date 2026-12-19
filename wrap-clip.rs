//! Run as a release example in host/linux. Optionally pass a file of plain text.
use exact_linux::Host;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::time::Instant;

fn main() -> Result<(), String> {
    let body = match std::env::args().nth(1) {
        Some(path) => std::fs::read_to_string(path).unwrap(),
        None => (0..32768)
            .map(|i| format!("Bin {i:05}: A2-94    17 counted."))
            .collect::<Vec<_>>()
            .join("\n"),
    };
    let source = format!(
        r##"component App:
  view:
    column width="100%" height="100%" background-color="#ffffff":
      text "All counts" height=42 font-size=22 font-weight=700
      scroll flex=1 min-height=0:
        text {body:?} white-space="pre-wrap" font-size=17 flex-shrink=0
        button "Back to scanner" height=44 flex-shrink=0
"##
    );
    let plan = contract::compile(&source).unwrap();
    let mut h = Host::boot(plan, "/", (), (), (384, 448))?;
    h.frame()?;
    let port = h.presented().unwrap().scrollers[0];
    let max = port.content as i32 - port.port.h;
    assert!(max > 74);
    let mut offset = 0;
    for origin in [0, max / 2, max] {
        h.wheel(160., 220., (origin - offset) as f32)?;
        h.frame()?;
        let mut times = vec![];
        let mut hashes = [0; 2];
        for i in 0..46 {
            let by = if (i % 2 == 0) == (origin == max) {
                -37
            } else {
                37
            };
            let now = Instant::now();
            h.wheel(160., 220., by as f32)?;
            let frame = h.frame()?;
            let elapsed = now.elapsed();
            let mut hash = DefaultHasher::new();
            frame.pixels.hash(&mut hash);
            if i < 2 {
                hashes[i] = hash.finish();
            }
            assert_eq!(hash.finish(), hashes[i % 2]);
            assert!(!h.stale());
            offset = h.presented().unwrap().scrollers[0].offset as i32;
            assert_eq!(offset, origin + if i % 2 == 0 { by } else { 0 });
            if i >= 6 {
                times.push(elapsed.as_secs_f64() * 1000.);
            }
        }
        assert_ne!(hashes[0], hashes[1]);
        times.sort_by(f64::total_cmp);
        let ms = (times[19] + times[20]) / 2.;
        println!(
            "{} bytes, offset {origin}/{max}, {ms:.3} ms, {hashes:x?}",
            body.len()
        );
    }
    Ok(())
}
