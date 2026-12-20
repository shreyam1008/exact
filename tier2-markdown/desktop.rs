use exact_linux::Host;
use exact_plan::Plan;
use exact_windows::{Display, Input, Program};
use std::fs;

fn main() -> Result<(), String> {
    let size = (393, 754);
    let binary = fs::read("linux.plan").unwrap();
    let mut linux = Host::boot(Plan::decode(&binary).unwrap(), "/", (), (), size)?;
    linux.frame()?;
    fs::write("linux.ppm", linux.presented().unwrap().frame.ppm()).unwrap();

    let plan = fs::read("windows.plan").unwrap();
    let windows = Program::decode(&plan, "/")?;
    let mut window = Display::open(&windows, size, 96, || {})?;
    let event = window.targets().capture(Input::Expose);
    window.deliver(event, |frame, _| Ok(frame))?;
    fs::write("windows.ppm", window.host.presented().unwrap().frame.ppm()).unwrap();
    Ok(())
}
