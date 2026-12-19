//! Pass the Linux plan of host/linux/tests/desktop/editor.contract.
use exact_linux::Host;
use exact_plan::Plan;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::time::Instant;

fn main() -> Result<(), String> {
    let path = std::env::args_os().nth(1).expect("editor.plan");
    let bytes = std::fs::read(path).unwrap();
    for size in [0, 16, 1024, 8192, 65536, 262144, 1048576] {
        let plan = Plan::decode(&bytes).unwrap();
        let mut host = Host::boot(plan, "/", (), (), (960, 660))?;
        host.frame()?;
        let field = host.find("title").unwrap();
        host.set_focus(Some(field));
        let mut text = "Survey on Friday".repeat(size / 16);
        assert_eq!(text.len(), size);
        host.enter(field, text.clone())?;
        host.frame()?;
        let mut total = vec![];
        let mut paint = vec![];
        let mut hash = DefaultHasher::new();
        for step in 1..=66 {
            let start = Instant::now();
            host.key_down(30, false)?;
            host.key_up(30);
            let before = Instant::now();
            let staged = host.stage();
            let elapsed = before.elapsed();
            host.present(staged)?;
            let time = start.elapsed();
            assert!(!host.stale());
            text.push('a');
            assert_eq!(host.field_text(field), text);
            host.presented().unwrap().frame.pixels.hash(&mut hash);
            if step > 6 {
                total.push(time.as_nanos());
                paint.push(elapsed.as_nanos());
            }
        }
        total.sort_unstable();
        paint.sort_unstable();
        println!(
            "{size} {} {} {} {:016x}",
            total[29],
            total[56],
            paint[29],
            hash.finish()
        );
    }
    Ok(())
}
