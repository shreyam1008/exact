use exact_linux::{frame::Clip, Frame, Picture};
use std::{
    hash::{DefaultHasher, Hash, Hasher},
    hint::black_box,
    time::Instant,
};
fn main() {
    for dim in std::env::args().skip(1) {
        let (w, h) = dim.split_once('x').unwrap();
        let (w, h) = (w.parse::<u32>().unwrap(), h.parse::<u32>().unwrap());
        for (name, round, scaled, alpha) in [
            ("rect", false, false, 255),
            ("round", true, false, 255),
            ("scale", true, true, 127),
            ("alpha", false, false, 127),
            ("clear", true, false, 0),
            ("fill", true, false, 127),
            ("border", true, false, 127),
        ] {
            let mut frame = Frame::new(w, h, 0x123456ff);
            let (width, height) = if scaled {
                (w / 2 + 3, h / 2 + 5)
            } else {
                (w, h)
            };
            let pic = Picture {
                width,
                height,
                pixels: (0..width * height)
                    .map(|x| (x.wrapping_mul(0x9e377900)) | alpha)
                    .collect(),
            };
            let rect = frame.bounds();
            let r = (h.min(w) / 5) as i32;
            let clip = Clip {
                rect,
                round: round.then_some((rect, [(r, r); 4])),
            };
            let mut samples = Vec::new();
            let iters = if name == "border" || name == "fill" {
                80
            } else if w >= 1024 {
                12
            } else {
                30
            };
            for i in 0..iters + 5 {
                let t = Instant::now();
                match name {
                    "fill" => frame.fill(rect, [(r, r); 4], clip, 0x6688cc7f),
                    "border" => frame.border(rect, [(r, r); 4], [2; 4], [0x6688cc7f; 4], clip),
                    _ => frame.picture(&pic, rect, clip),
                }
                black_box(&frame.pixels);
                let dt = t.elapsed().as_nanos();
                if i >= 5 {
                    samples.push(dt);
                }
            }
            samples.sort_unstable();
            let mut hash = DefaultHasher::new();
            frame.pixels.hash(&mut hash);
            println!(
                "{dim} {name} {} {} {:016x}",
                samples[(iters - 1) / 2],
                samples[(iters * 95 - 1) / 100],
                hash.finish()
            );
        }
    }
}
