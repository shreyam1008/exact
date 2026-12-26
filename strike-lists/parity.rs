//! Compare the complete public edits (including UTF-16 ranges) and both wire replies.
fn check(s: &str, edges: [u32; 4]) {
    let [i, j, k, l] = edges;
    let a = base::Range::new(i, l);
    let b = change::Range::new(i, l);
    let x = base::edit(s, a, base::Command::Strike);
    let y = change::edit(s, b, change::Command::Strike);
    assert_eq!(format!("{x:?}"), format!("{y:?}"), "{s:?} {edges:?}");
    assert_eq!(
        base::wire::edit(s, a, "strike", ""),
        change::wire::edit(s, b, "strike", ""),
        "{s:?} {edges:?}"
    );
    let a = [base::Range::new(k, l), base::Range::new(i, j)];
    let b = [change::Range::new(k, l), change::Range::new(i, j)];
    let x = base::edit_ranges(s, &a, &base::Command::Strike);
    let y = change::edit_ranges(s, &b, &change::Command::Strike);
    assert_eq!(format!("{x:?}"), format!("{y:?}"), "{s:?} {edges:?}");
    assert_eq!(
        base::wire::edit_ranges(s, &a, "strike", ""),
        change::wire::edit_ranges(s, &b, "strike", ""),
        "{s:?} {edges:?}"
    );
}

fn main() {
    let mut seed: u64 = std::env::args().nth(1).unwrap().parse().unwrap();
    let mut next = |n| {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        (seed >> 32) as usize % n
    };
    let mut cases = 0;
    let parts = [
        "a",
        " ~ ",
        "b",
        "~",
        "~~",
        "~~~",
        "~~~~",
        "\\",
        "\\~",
        "\\\\~",
        "`~`",
        "` \\~ `",
        "``a~`b~``",
        "**`~`**",
        "*",
        "**",
        "_",
        "~~a~~",
        "~a~ b",
        "a~b",
        "`",
        "``",
        "\n",
        "\r\n",
        " ",
        "\n\n",
        "```\n",
        "\n~~~\n",
        " > ",
        "- [x] ",
        "- ",
        "1. ",
        " | ",
        "🌱",
        "e\u{301}",
        "雪",
        "אב",
        "[~](x~)",
        "![`~`](url)",
        "[(~)](a\\~)",
        "https://a.test/~",
        "[^a]",
        "[^~]: ",
        "\t",
    ];
    for _ in 0..20000 {
        let mut s = String::new();
        for _ in 0..next(24) + 1 {
            s.push_str(parts[next(parts.len())]);
        }
        let len = s.encode_utf16().count() as u32;
        let mut stops = vec![0, len];
        for (i, c) in s.encode_utf16().enumerate() {
            if c == b'~' as u16 {
                stops.extend([i as u32, i as u32 + 1]);
            }
        }
        let mut ends = std::array::from_fn(|_| stops[next(stops.len())]);
        ends.sort_unstable();
        check(&s, ends);
        check(&s, [0, ends[1], ends[2], len]);
        cases += 2;
    }
    println!("{cases} selections, {} comparisons", 4 * cases);
}
