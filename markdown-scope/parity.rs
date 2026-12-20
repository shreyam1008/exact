//! Link two builds as `base` and `change`. Compare the public wire replies, including UTF-16 offsets.
use std::env;
fn check(s: &str, a: u32, b: u32) {
    let old = base::Range::new(a, b);
    let new = change::Range::new(a, b);
    assert_eq!(
        base::wire::selection(s, old),
        change::wire::selection(s, new),
        "{s:?} {a}..{b}"
    );
    for cmd in [
        "newline",
        "paragraph",
        "bold",
        "italic",
        "code",
        "strike",
        "link",
    ] {
        let arg = if cmd == "link" {
            "https://example.org/a"
        } else {
            ""
        };
        let left = base::wire::edit(s, old, cmd, arg);
        let right = change::wire::edit(s, new, cmd, arg);
        assert_eq!(left, right, "{s:?} {a}..{b} {cmd}");
    }
}

fn main() {
    let mut seed: u64 = env::args().nth(1).unwrap_or("1234".into()).parse().unwrap();
    let mut next = |n: usize| {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        ((seed >> 32) as usize) % n
    };
    let mut count = 0;
    for s in [
        "",
        "\n\n",
        "\n\r\n\n",
        "\n\n**α**\n\n\n*é*\n",
        "🌊\r\n\r\n# A\r\n\r\nb",
        "1. a\n\n2. b\nlazy\n3. c",
        "1. a\r\n\r\n2. b\r\nlazy\r\n3. c",
        "\n\n1. foo\r\r\n2. x",
        "before\n\n   ```rust\n\n**bold**\n\n```",
        "a\n\n~~~\n\n~\n\n~~~\n\n~~~\n\nx\n\n",
        "a\n\n**b\nc**\n\nd",
        "1. a\n   xx\n2. b\n\n3. c\n4. d",
        "> a\n>\n\n> b\nc",
        "~~~~\n\n**x**\n\n~~~\n\np",
        "```\n\n1. a\n\n2. b\n\n```",
        "~~~\n\nx\n\n",
        "a|b\n-|-\n```|c\n\n1. a\n2. b",
        "a\n\n1|2\n-|-\n**A**|β\n\nc",
        "[^f]: x\n\nf[^f]\n\nend\n",
        "A\n\n- [x] **z**\n  *a*\n\n   \n",
    ] {
        let n = s.encode_utf16().count() as u32;
        for a in 0..=n + 1 {
            for b in 0..=n + 1 {
                check(s, a, b);
                count += 1;
            }
        }
    }
    let lines = [
        "",
        " ",
        "\t",
        ">",
        "  > > ",
        "a",
        " é 🗺️",
        "你好",
        "**abc",
        "de**",
        "e\u{301}",
        "#### Heading",
        "_a_",
        "---",
        "1. **a**",
        "2. b",
        "  1) *x*",
        "    tail",
        "  - [X] a",
        "> 1. hi",
        "> q",
        "- [ ]",
        " - x",
        "```rust",
        "~~~",
        "   ~~~~",
        "```",
        "``",
        "    ```",
        "a | b",
        "| - | - |",
        "| ` | ",
        "~~~ | cell",
        "[^fn]",
        "[^fn]: *x*",
        "![fig](map)",
        "[x](u)",
        "`c`",
        "~~a~~",
        "*a* **b**",
        "[**ab**](u)",
        "🙂\r",
        "\r",
    ];
    let breaks = ["\n", "\n", "\r\n", "\n\n", "\n\n\n", "\r\n\r\n", "\n \n"];
    for _ in 0..12000 {
        let mut s = String::new();
        for _ in 0..(next(14) + 1) {
            s += lines[next(lines.len())];
            s += breaks[next(breaks.len())];
        }
        s += lines[next(lines.len())];
        let n = s.encode_utf16().count();
        let x = next(n + 1) as u32;
        for (a, b) in [
            (x, x),
            (0, 0),
            (n as u32, n as u32),
            (u32::MAX, u32::MAX),
            (0, n as u32),
            (x, next(n + 3) as u32),
            (x.saturating_sub(3), x + 4),
            (next(n + 3) as u32, x),
        ] {
            check(&s, a, b);
            count += 1;
        }
    }
    println!("{count} ranges, {} identical replies", count * 8);
}
