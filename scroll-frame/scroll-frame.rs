//! Run from the Exact tree as an example in host/linux/examples.
//! Pass the path to the survey app.contract. No display server is needed.
use exact_linux::{Held, Host};
use exact_scene::{ClipRect, ScrollExtent};

fn main() -> Result<(), String> {
    let path = std::env::args().nth(1).expect("pass app.contract");
    let source = std::fs::read_to_string(path).unwrap();
    for border in [0, 12] {
        let app = source.replace("border-width=12", &format!("border-width={border}"));
        for method in ["wheel", "End", "Tab"] {
            let plan = contract::compile(&app).unwrap();
            let mut host = Host::boot(plan, "/", (), (), (384, 448))?;
            host.frame()?;
            if method == "wheel" {
                host.wheel(160., 220., 900.)?;
            } else {
                host.stroke(method, Held::default(), false)?;
            }
            host.frame()?;
            let port = host.presented().unwrap().scrollers[0];
            let scene = host.snapshot();
            let height = scene.item(port.node).unwrap().node.height;
            let clip = scene.row::<ClipRect>(port.node).unwrap().0;
            let extent = scene.row::<ScrollExtent>(port.node).unwrap().0;
            let expected = extent.height - height;
            let shown = host.presented().unwrap();
            let button = host.find("save").unwrap();
            let target = shown.controls.iter().find(|c| c.node == button).unwrap();
            let visible = target.rect.intersect(target.clip).h;
            let y = port.port.y as f32 + clip.y + clip.height - 20.;
            host.pointer_down(180., y)?;
            host.pointer_up(180., y)?;
            host.frame()?;
            let saved = host.text("status").as_deref() == Some("Readings saved");
            println!(
                "{border:2}px {method:5}  offset {}/{expected}  visible {visible}/40  saved {saved}",
                port.offset
            );
        }
    }
    Ok(())
}
