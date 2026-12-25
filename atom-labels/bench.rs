//! Compare two optimized builds of exact-markdown. Run from the SDK root.
use std::hint::black_box;
#[cfg(not(counts))]
use std::time::Instant;

#[cfg(counts)]
mod allocations;

const KINDS: &str = r#"[{"name":"cite","link":"cite:"},{"name":"file","link":"relative"},{"name":"mention","prefix":"@"}]"#;
const FACES: &str = r#"[{"source":"[**map**](map.txt)"},{"source":"@ada","label":"Ada"}]"#;

fn bench<T, U>(case: &str, a: impl Fn() -> T, b: impl Fn() -> U) {
    #[cfg(counts)]
    {
        let (_, x, bx, _) = allocations::measure(a);
        let (_, y, by, _) = allocations::measure(b);
        println!("{case},{x},{y},{bx},{by}");
    }
    #[cfg(not(counts))]
    {
        let mut samples = [vec![], vec![]];
        let times = if case.contains("tiny") { 200 } else { 1 };
        for i in 0..16 {
            for side in [i % 2, 1 - i % 2] {
                let start = Instant::now();
                for _ in 0..times {
                    if side == 0 {
                        drop(black_box(a()));
                    } else {
                        drop(black_box(b()));
                    }
                }
                if i >= 4 {
                    samples[side].push(start.elapsed().as_nanos() as f64 / times as f64 / 1000.);
                }
            }
        }
        let [x, y] = samples.map(|mut v| {
            v.sort_by(f64::total_cmp);
            (v[5] + v[6]) / 2.
        });
        println!("{case},{x:.3},{y:.3}");
    }
}

fn main() {
    let file = format!(
        "Title | File\n--- | ---\n{}",
        "North bank | [**map**](map.txt) \n".repeat(4096)
    );
    for (case, s, expected) in [
        ("tiny", "See [**map**](cite:1) here".into(), 1),
        ("plain", "[1](cite:a) ".repeat(4096), 4096),
        ("marked1", "[**1**](cite:a) ".repeat(1024), 1024),
        ("marked2", "[**1**](cite:a) ".repeat(2048), 2048),
        ("marked4", "[**1**](cite:a) ".repeat(4096), 4096),
        ("marked8", "[**1**](cite:a) ".repeat(8192), 8192),
        ("files", file, 4096),
        ("split", "[**1**](cite:a)\n\n".repeat(4096), 4096),
        ("other", "[1](note:a) ".repeat(4096), 0),
        ("prefix", "@ada ".repeat(4096), 4096),
        ("mixed", "@ada [**1**](cite:a) ".repeat(2048), 4096),
    ] {
        let faces = match case {
            "prefix" | "mixed" | "files" => FACES,
            _ => "[]",
        };
        let left = base::Atoms::parse(KINDS, faces);
        let right = change::Atoms::parse(KINDS, faces);
        let a = || base::style_with(black_box(&s), None, &left);
        let b = || change::style_with(black_box(&s), None, &right);
        assert_eq!(a().atoms.len(), expected, "{case}");
        assert_eq!(format!("{:?}", a()), format!("{:?}", b()));
        bench(&format!("style,{case},{}", s.len()), a, b);
        if ["tiny", "marked4", "files", "split", "other", "prefix"].contains(&case) {
            let a = || base::pieces_with(black_box(&s), &left);
            let b = || change::pieces_with(black_box(&s), &right);
            assert_eq!(format!("{:?}", a()), format!("{:?}", b()));
            bench(&format!("pieces,{case},{}", s.len()), a, b);
        }
    }
}
