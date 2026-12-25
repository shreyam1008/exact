package dev.exact.axisprobe;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.fonts.Font;
import android.graphics.fonts.FontVariationAxis;
import android.graphics.text.PositionedGlyphs;
import android.graphics.text.TextRunShaper;
import android.os.Build;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;

public class AxisReference extends android.app.Instrumentation {
    static final int W = 800, H = 160, X = 30, Y = 108;
    static final float NONE = PositionedGlyphs.NO_OVERRIDE;
    static final Map<String, Font> fonts = new LinkedHashMap<>();
    static final LinkedHashSet<String> seen = new LinkedHashSet<>();

    static java.io.PrintStream out;

    static String axes(Font font, float weight, float italic) {
        StringBuilder out = new StringBuilder();
        FontVariationAxis[] base = font.getAxes();
        if (base != null) for (FontVariationAxis a : base) {
            String tag = a.getTag();
            if (weight != NONE && tag.equals("wght")) continue;
            if (italic != NONE && tag.equals("ital")) continue;
            out.append(",'").append(tag).append("' ").append(a.getStyleValue());
        }
        if (weight != NONE) out.append(",'wght' ").append(weight);
        if (italic != NONE) out.append(",'ital' ").append(italic);
        return out.length() == 0 ? "" : out.substring(1);
    }

    static Font rebuild(Font original, String axes) throws Exception {
        String key = original.getFile().getAbsolutePath() + "#" + original.getTtcIndex() + "?" + axes;
        if (!fonts.containsKey(key)) {
            Font.Builder b = new Font.Builder(original.getFile()).setTtcIndex(original.getTtcIndex());
            if (!axes.isEmpty()) b.setFontVariationSettings(FontVariationAxis.fromFontVariationSettings(axes));
            fonts.put(key, b.build());
        }
        return fonts.get(key);
    }

    static int diff(int[] a, int[] b) {
        int n = 0;
        for (int i = 0; i < a.length; i++) if (a[i] != b[i]) n++;
        return n;
    }

    static String ink(int[] pixels) {
        int n = 0, left = W, right = -1;
        for (int i = 0; i < pixels.length; i++) if (pixels[i] != Color.WHITE) {
            if (i % W == 0 || i % W == W - 1 || i < W || i >= pixels.length - W)
                throw new AssertionError("clipped");
            left = Math.min(left, i % W);
            right = Math.max(right, i % W);
            n++;
        }
        if (n == 0) throw new AssertionError("empty");
        return n + "/" + (right - left + 1);
    }

    static int[][] sample(String text, int px, int weight, boolean italic, int[][] regular) throws Exception {
        Paint ref = new Paint(Paint.ANTI_ALIAS_FLAG);
        ref.setTextSize(px);
        ref.setTypeface(Typeface.create(Typeface.SANS_SERIF, weight, italic));
        Paint glyph = new Paint(Paint.ANTI_ALIAS_FLAG);
        glyph.setTextSize(px);
        PositionedGlyphs g = TextRunShaper.shapeTextRun(text, 0, text.length(), 0, text.length(), 0, 0, false, ref);
        int n = g.glyphCount();
        Font[][] faces = new Font[2][n];
        int[] ids = new int[n];
        float[] pos = new float[2 * n];
        String style = weight + (italic ? "i" : "u");
        for (int i = 0; i < n; i++) {
            Font f = g.getFont(i);
            String base = axes(f, NONE, NONE);
            String effective = axes(f, g.getWeightOverride(i), g.getItalicOverride(i));
            seen.add(style + " " + f.getFile() + "#" + f.getTtcIndex() + " [" + base + "] -> [" +
                effective + "] fakeBold=" + g.getFakeBold(i) + " fakeItalic=" + g.getFakeItalic(i));
            faces[0][i] = rebuild(f, base);
            faces[1][i] = rebuild(f, effective);
            ids[i] = g.getGlyphId(i);
            pos[2 * i] = X + g.getGlyphX(i);
            pos[2 * i + 1] = Y + g.getGlyphY(i);
        }
        int[][] pixels = new int[3][W * H];
        Bitmap bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bitmap);
        for (int m = 0; m < 3; m++) {
            bitmap.eraseColor(Color.WHITE);
            if (m == 0) c.drawText(text, X, Y, ref);
            else for (int i = 0; i < n;) {
                Font f = faces[m - 1][i];
                int j = i + 1;
                while (j < n && faces[m - 1][j] == f) j++;
                c.drawGlyphs(ids, i, pos, 2 * i, j - i, f, glyph);
                i = j;
            }
            bitmap.getPixels(pixels[m], 0, W, 0, 0, W, H);
        }
        bitmap.recycle();
        out.printf(Locale.ROOT, "%s\t%d\t%s\t%d\t%.2f\t%.2f\t%s\t%s\t%s\t%d\t%d\t%d\t%d\t%d%n",
            text, px, style, n, ref.measureText(text), g.getAdvance(), ink(pixels[0]), ink(pixels[1]),
            ink(pixels[2]), diff(pixels[0], pixels[1]), diff(pixels[0], pixels[2]),
            regular == null ? 0 : diff(regular[0], pixels[0]), regular == null ? 0 : diff(regular[1], pixels[1]),
            regular == null ? 0 : diff(regular[2], pixels[2]));
        return pixels;
    }


    @Override public void onCreate(android.os.Bundle args) { start(); }

    @Override public void onStart() {
        android.os.Bundle result = new android.os.Bundle();
        java.io.ByteArrayOutputStream data = new java.io.ByteArrayOutputStream();
        out = new java.io.PrintStream(data);
        int code = android.app.Activity.RESULT_OK;
        try {
            run();
        } catch (Throwable e) {
            e.printStackTrace(out);
            code = android.app.Activity.RESULT_CANCELED;
        }
        result.putString("stream", data.toString());
        finish(code, result);
    }

    static void run() throws Exception {
        out.println(Build.FINGERPRINT + " SDK=" + Build.VERSION.SDK_INT + " locale=" + Locale.getDefault());
        out.println("text\tpx\tstyle\tglyphs\tmeasure\tadvance\trefInk/width\tbaseInk/width\taxisInk/width\tbaseDiff\taxisDiff\trefVsRegular\tbaseVsRegular\taxisVsRegular");
        for (String text : new String[]{"North bank", "level", "Café au lait", "A水B", "A😀B", "AकB"}) {
            int px = text.equals("level") ? 55 : 77;
            int[][] regular = sample(text, px, 400, false, null);
            sample(text, px, 700, false, regular);
            sample(text, px, 400, true, regular);
            sample(text, px, 700, true, regular);
        }
        for (String line : seen) out.println(line);
    }
}
