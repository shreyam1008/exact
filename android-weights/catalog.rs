//! An out-of-tree check of the public Android shaper boundary. See catalog.py.
use exact_layout::{
    BidiLevel, FeatureSetId, FontId, FontMetrics, FontStyle, Lang, Script, ShapeRequest, Shaper,
};
use exact_text_android::{
    AndroidShaper, AndroidShaperBridge, HostGlyph, HostShapeRequest, HostShapedRun,
};

#[derive(Default)]
struct Bridge {
    mode: usize,
    key: String,
    weight: u16,
    metrics: usize,
}

impl AndroidShaperBridge for Bridge {
    fn shape_run(&mut self, req: &HostShapeRequest<'_>) -> HostShapedRun {
        assert_eq!((req.face_key, req.weight), (&*self.key, self.weight));
        let len = if self.mode == 3 {
            0
        } else {
            req.target_utf16_len
        };
        let glyphs = (0..len)
            .map(|i| HostGlyph {
                face_key: match self.mode {
                    0 => req.face_key.into(),
                    1 => "shared.ttf#0".into(),
                    _ => String::new(),
                },
                id: req.weight as u32,
                advance: 8.,
                x_offset: 0.,
                y_offset: 0.,
                utf16_index: (req.target_utf16_start + i) as u32,
            })
            .collect();
        HostShapedRun {
            glyphs,
            total_advance: len as f32 * 8.,
        }
    }

    fn font_metrics(&mut self, key: &str, size: f32, weight: u16) -> FontMetrics {
        assert_eq!((key, weight), (&*self.key, self.weight));
        self.metrics += 1;
        FontMetrics {
            ascent: weight as f32,
            descent: size,
            line_gap: 0.,
            x_height: 0.,
            alphabetic_baseline: 0.,
            ideographic_baseline: 0.,
            hanging_baseline: 0.,
        }
    }

    fn word_boundaries(&mut self, _: &str, _: &str) -> Option<Vec<usize>> {
        None
    }
    fn provider_version(&self) -> String {
        "test".into()
    }
}

#[test]
fn interleaved_requests() {
    let mut checked = 0;
    for mode in 0..4 {
        let mut s = AndroidShaper::new(Bridge {
            mode,
            ..Default::default()
        });
        s.fonts.register_custom_stack(8, vec!["serif".into()]);
        s.fonts
            .register_custom_stack(9, vec!["family:Cards".into(), "sans-serif".into()]);
        let mut count = None;
        for order in [
            [600, 700, 200, 400, 300, 100, 900, 800, 500],
            [900, 800, 700, 600, 500, 400, 300, 200, 100],
            [100, 200, 300, 400, 500, 600, 700, 800, 900],
        ] {
            s.reset_session_caches();
            for weight in order {
                let bold = if weight >= 600 { ":bold" } else { "" };
                let suffix = if weight == 400 {
                    String::new()
                } else {
                    format!(":w{weight}")
                };
                for (font, key) in [
                    (FontId(0), format!("sans-serif{bold}")),
                    (FontId::generic(0, false), format!("sans-serif{bold}")),
                    (FontId::generic(0, true), format!("sans-serif{bold}:italic")),
                    (FontId::generic(1, true), format!("serif{bold}:italic")),
                    (FontId::generic(2, false), format!("monospace{bold}")),
                    (FontId::generic(3, false), format!("sans-serif{bold}")),
                    (FontId::custom_stack(8, true), format!("serif{bold}:italic")),
                    (
                        FontId::custom_stack(9, true),
                        format!("stack:Cards|sans-serif{suffix}:italic"),
                    ),
                    (FontId::custom_stack(10, false), format!("sans-serif{bold}")),
                ] {
                    s.bridge.key = key;
                    s.bridge.weight = weight;
                    for size in [12., 18., 32.] {
                        let style = FontStyle {
                            font,
                            weight,
                            size,
                            ..Default::default()
                        };
                        let spans = s.fallback("two words", &style, Lang(0));
                        assert_eq!(spans.len(), 1);
                        let id = spans[0].1;
                        assert_eq!(s.fonts.face_key(id).1, weight);
                        assert_eq!(id.size(), size);
                        let metrics = s.metrics(id);
                        assert_eq!((metrics.ascent, metrics.descent), (weight as f32, size));
                        let before = s.bridge.metrics;
                        assert_eq!(s.metrics(id), metrics);
                        assert_eq!(s.bridge.metrics, before);
                        let run = s.shape(&ShapeRequest {
                            paragraph: "two words",
                            shared: None,
                            context: 0..9,
                            target: 4..9,
                            font: id,
                            features: FeatureSetId(0),
                            level: BidiLevel(0),
                            script: Script(0),
                            lang: Lang(0),
                        });
                        assert_eq!(run.font, id);
                        assert_eq!(run.glyphs.len(), if mode == 3 { 0 } else { 5 });
                        assert!(run.glyphs.iter().all(|g| g.id == weight as u32));
                        checked += 1;
                    }
                }
            }
            let n = s.fonts.faces().len();
            assert_eq!(n, *count.get_or_insert(n));
        }
    }
    assert_eq!(checked, 2916);
}
