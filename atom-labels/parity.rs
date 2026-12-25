//! Compare rendered pieces, label and range records, reveal, copy and toolbar facts.
use std::env;
const KINDS: &str = r#"[{"name":"cite","link":"cite:"},{"name":"file","link":"relative"},{"name":"mention","prefix":"@"}]"#;
const FACES: &str = r#"[{"source":"[**map**](map.txt)"},{"source":"[1](cite:a)","label":"Note"},{"source":"@ada","label":"Ada"}]"#;

fn main() {
    let mut seed: u64 = env::args().nth(1).unwrap().parse().unwrap();
    let mut choose = |n| {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        (seed >> 32) as usize % n
    };
    let parts = [
        "Café 🌱 ",
        "[1](cite:a)",
        "[**map**](map.txt)",
        "[a *🌱* b](cite:1)",
        "**",
        "[![i](cite:2)](cite:1)",
        "[**[a](cite:b)**](cite:c)",
        " [@ada](x) ",
        " @ada ",
        "[`a`](cite:y)",
        "![map](cite:2)",
        "[![map](plot.png) *here*](cite:k)",
        "[**a _b_** ~~c~~](cite:v)",
        "[x](cite:4\n \"a\")",
        " [_אב_](CITE:aa) ",
        "[a\nb](cite:3)",
        "[x](u)",
        "x|y\n-|-\n",
        "|",
        " ",
        "\n",
        "\r\n",
        "\n\n",
        "~~~\n",
        "`",
        "*",
        "_",
        "[",
        "](cite:z)",
        "\\*",
        "~~",
        "[^a]",
        " > ",
        "- ",
        "\u{301}",
        "🚀",
    ];
    let mut checks = 0;
    for faces in [FACES, "[]"] {
        let left = base::Atoms::parse(KINDS, faces);
        let right = change::Atoms::parse(KINDS, faces);
        for _ in 0..8000 {
            let mut s = String::new();
            for _ in 0..choose(24) + 1 {
                s.push_str(parts[choose(parts.len())]);
            }
            let n = s.encode_utf16().count() + 3;
            let (a, b) = (choose(n) as u32, choose(n) as u32);
            let r = base::Range::new(a, b);
            let t = change::Range::new(a, b);
            macro_rules! same {
                ($a:expr,$b:expr) => {{
                    assert_eq!(format!("{:?}", $a), format!("{:?}", $b), "{s:?} {a}..{b}");
                    checks += 1;
                }};
            }
            same!(
                base::style_with(&s, None, &left),
                change::style_with(&s, None, &right)
            );
            same!(
                base::style_with(&s, Some(r), &left),
                change::style_with(&s, Some(t), &right)
            );
            same!(
                base::pieces_with(&s, &left),
                change::pieces_with(&s, &right)
            );
            same!(base::plain_with(&s, &left), change::plain_with(&s, &right));
            same!(
                base::plain_range(&s, r, &left),
                change::plain_range(&s, t, &right)
            );
            same!(
                base::wire::selection_with(&s, r, &left),
                change::wire::selection_with(&s, t, &right)
            );
        }
    }
    println!("{checks} comparisons matched");
}
