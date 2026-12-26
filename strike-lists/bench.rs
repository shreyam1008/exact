//! Link the two builds together so adjacent samples have the same inputs and load.
use std::hint::black_box;
#[cfg(not(counts))]
use std::time::Instant;
#[cfg(counts)]
mod allocations;

fn compare<T, U>(name: &str, a: impl Fn() -> T, b: impl Fn() -> U) {
    #[cfg(counts)]
    {
        let (_, ac, ab, _) = allocations::measure(a);
        let (_, bc, bb, _) = allocations::measure(b);
        println!("{name},{ac},{bc},{ab},{bb}");
    }
    #[cfg(not(counts))]
    {
        let batch = if name.contains("tiny") { 256 } else { 1 };
        let mut samples = [Vec::new(), Vec::new()];
        for i in 0..15 {
            for side in [i % 2, 1 - i % 2] {
                let t = Instant::now();
                for _ in 0..batch {
                    if side == 0 {
                        drop(black_box(a()));
                    } else {
                        drop(black_box(b()));
                    }
                }
                if i >= 4 {
                    samples[side].push(t.elapsed().as_nanos() as f64 / batch as f64);
                }
            }
        }
        let [old, new] = samples.map(|mut v| {
            v.sort_by(f64::total_cmp);
            v[5]
        });
        println!("{name},{old:.1},{new:.1}");
    }
}

fn main() {
    for (case, row, after, count) in [
        ("tiny", "- [x] ~52 cm", "- [x] ~~\\~52 cm~~", 1),
        (
            "marked",
            "- [x] **Gate** `52` cm",
            "- [x] ~~**Gate** `52` cm~~",
            256,
        ),
        (
            "marked",
            "- [x] **Gate** `52` cm",
            "- [x] ~~**Gate** `52` cm~~",
            1024,
        ),
        (
            "marked",
            "- [x] **Gate** `52` cm",
            "- [x] ~~**Gate** `52` cm~~",
            2048,
        ),
        (
            "marked",
            "- [x] **Gate** `52` cm",
            "- [x] ~~**Gate** `52` cm~~",
            4096,
        ),
        (
            "marked",
            "- [x] **Gate** `52` cm",
            "- [x] ~~**Gate** `52` cm~~",
            8192,
        ),
        (
            "tilde",
            "- [x] ~**Gate** `52` cm",
            "- [x] ~~\\~**Gate** `52` cm~~",
            4096,
        ),
        (
            "plain",
            "- [x] Gate 3: 52 cm",
            "- [x] ~~Gate 3: 52 cm~~",
            4096,
        ),
        ("other", "Gate 3: 52 cm", "~~Gate 3: 52 cm~~", 4096),
        (
            "unicode",
            "- [ ] 🌱 `~` Café~",
            "- [ ] ~~🌱 `~` Café\\~~~",
            2048,
        ),
        ("remove", "- [x] ~~done~~", "- [x] done", 4096),
    ] {
        let text = vec![row; count].join("\n");
        let len = text.encode_utf16().count() as u32;
        let a = base::Range::new(0, len);
        let b = change::Range::new(0, len);
        let old = || base::edit(black_box(&text), a, base::Command::Strike);
        let new = || change::edit(black_box(&text), b, change::Command::Strike);
        assert_eq!(format!("{:?}", old()), format!("{:?}", new()), "{case}");
        let expected = vec![after; count].join("\n");
        assert!(
            new().apply(&text) == expected,
            "{case}: {}",
            &new().apply(&text)[..after.len()]
        );
        let id = format!("{case},{count},{}", text.len());
        compare(&format!("strike,{id}"), old, new);
        if count == 4096 && case == "marked" {
            let old = || base::wire::edit(black_box(&text), a, "strike", "");
            let new = || change::wire::edit(black_box(&text), b, "strike", "");
            assert!(old() == new() && new().starts_with("{\"replacements\":"));
            compare(&format!("wire,{id}"), old, new);
            compare(
                &format!("italic,{id}"),
                || base::edit(black_box(&text), a, base::Command::Italic),
                || change::edit(black_box(&text), b, change::Command::Italic),
            );
        }
    }
}
