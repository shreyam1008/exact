type Breaker = fn(&str, Option<u32>, WhiteSpace, bool, &mut dyn FnMut(&str, u32) -> bool) -> bool;

fn main() {
    use WhiteSpace::*;
    let mut seed = 4781u32;
    let mut pick = |n: usize| {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (seed >> 10) as usize % n
    };
    let pieces = [
        " ",
        "    ",
        "wi",
        "W",
        "\n",
        "\n\n",
        "\r\n",
        "\t",
        "\u{c}",
        "\r",
        "\0",
        "👩🏽‍🏫",
        "🏽",
        "\u{200d}",
        "🇳🇵",
        "🇦",
        "ि",
        "é",
        "\u{301}",
        "\u{a0}",
        "川",
        "م",
        "x ",
    ];
    let mut cases = 0;
    for _ in 0..3200 {
        let text: String = (0..pick(36)).map(|_| pieces[pick(pieces.len())]).collect();
        for space in [Normal, Nowrap, Pre, PreWrap, PreLine] {
            for limit in [None, Some(0), Some(9), Some(pick(350) as u32)] {
                for split in [false, true] {
                    for stop in [1, 3, usize::MAX] {
                        let collect = |run: Breaker| {
                            let mut lines = Vec::new();
                            let done = run(&text, limit, space, split, &mut |s, width| {
                                lines.push((s.to_owned(), width));
                                lines.len() < stop
                            });
                            (done, lines)
                        };
                        assert_eq!(
                            collect(base),
                            collect(patch),
                            "{text:?} {space:?} {limit:?} {split} {stop}"
                        );
                        cases += 1;
                    }
                }
            }
        }
    }
    println!("bitmap-wrap={BREAKS_WORDS} {cases} comparisons matched");
    for split in [false, true] {
        for sep in [" ", "\n"] {
            let mut previous = None;
            for size in [16384, 262144, 1048576] {
                let note = format!("Site A at marker 5. Water fine.{sep}").repeat(size / 32);
                let steps = [count_base, count_patch].map(|run| {
                    let visits = std::cell::Cell::new(0);
                    let mut rows = 0;
                    assert!(!run(
                        &visits,
                        &note,
                        Some(384),
                        PreWrap,
                        split,
                        &mut |_, _| {
                            rows += 1;
                            rows < 20
                        }
                    ));
                    assert_eq!(rows, 20);
                    visits.get()
                });
                println!("split={split} sep={sep:?} bytes={size} visits={steps:?}");
                assert_eq!(*previous.get_or_insert(steps[1]), steps[1]);
                assert!(steps[1] <= steps[0]);
            }
        }
    }
}
