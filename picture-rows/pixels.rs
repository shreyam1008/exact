use exact_linux::{frame::Clip, Frame, Picture, Rect};
use std::io::{self, Write};
fn main() -> io::Result<()> {
    let mut seed = 19u32;
    let mut rnd = |n: u32| {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (seed >> 8) % n
    };
    let mut out = io::BufWriter::new(io::stdout().lock());
    for i in 0..8192 {
        let mut frame = Frame::new(37, 23, 0x347561ff);
        let (width, height) = (rnd(39), rnd(30));
        let pic = Picture {
            width,
            height,
            pixels: (0..width * height)
                .map(|_| (rnd(1 << 24) << 8) | [0, 1, 70, 128, 254, 255][rnd(6) as usize])
                .collect(),
        };
        let mut region = || {
            Rect::snap(
                rnd(55) as f32 - 22.,
                rnd(38) as f32 - 17.,
                rnd(70) as f32,
                rnd(52) as f32,
            )
        };
        let rect = region();
        let clip = Clip {
            rect: if i % 3 == 0 { frame.bounds() } else { region() },
            round: (i % 4 != 0).then_some((region(), [(8, 4), (6, 5), (4, 8), (3, 9)])),
        };
        frame.picture(&pic, rect, clip);
        if i % 5 == 0 {
            frame.fill(rect, [(3, 6); 4], clip, 0x55667755);
        }
        if i % 7 == 0 {
            frame.border(
                rect,
                [(3, 3); 4],
                [1, 3, 5, 2],
                [0xff0000ff, 0x00112233, 0, 0x123456ff],
                clip,
            );
        }
        for pixel in frame.pixels {
            out.write_all(&pixel.to_le_bytes())?;
        }
    }
    out.flush()
}
