package dev.exact.clusterprobe;

import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.text.PositionedGlyphs;
import android.graphics.text.TextRunShaper;
import android.os.Build;
import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.lang.reflect.Method;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Locale;

/** Inspect the sample APK's actual packed glyphs, without starting an Exact session. */
public class ClusterProbe extends android.app.Instrumentation {
    Object bridge;
    Method method;
    PrintStream out;
    int calls, good;

    byte[] shape(String context, int start, int length, float size, boolean rtl) throws Exception {
        return (byte[]) method.invoke(bridge, context, start, length, "sans-serif", size, 400, rtl, "");
    }

    void compare(String marked, String prefix, String suffix, float size) throws Exception {
        // Brackets delimit an expected span, whether its first glyph is in an emoji or a flags font.
        int left = prefix.length() + marked.indexOf('[');
        int right = prefix.length() + marked.indexOf(']') - 1;
        String text = marked.replace("[", "").replace("]", "");
        String context = prefix + text + suffix;
        int start = prefix.length(), len = text.length();
        ByteBuffer buf = ByteBuffer.wrap(shape(context, start, len, size, false)).order(ByteOrder.LITTLE_ENDIAN);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTypeface(Typeface.create(Typeface.SANS_SERIF, 400, false));
        p.setTextSize(size);
        PositionedGlyphs ref = TextRunShaper.shapeTextRun(context, start, len, 0, context.length(), 0, 0, false, p);
        if (ref.getAdvance() != buf.getFloat()) throw new AssertionError("total");
        String[] faces = new String[buf.getInt()];
        for (int i = 0; i < faces.length; i++) {
            byte[] b = new byte[Short.toUnsignedInt(buf.getShort())];
            buf.get(b);
            faces[i] = new String(b, StandardCharsets.UTF_8);
        }
        int count = buf.getInt();
        if (count != ref.glyphCount()) throw new AssertionError("count");
        int[] offsets = new int[count + 1];
        offsets[count] = start + len;
        int emoji = -1;
        for (int i = 0; i < count; i++) {
            if (buf.getInt() != ref.getGlyphId(i)) throw new AssertionError("glyph");
            String key = faces[Short.toUnsignedInt(buf.getShort())];
            String file = ref.getFont(i).getFile().getAbsolutePath();
            if (!key.startsWith(file + "#")) throw new AssertionError("face: " + key);
            if (file.contains("Emoji")) {
                if (emoji != -1) throw new AssertionError("more than one emoji: " + text);
                emoji = i;
            }
            buf.position(buf.position() + 12);
            offsets[i] = buf.getInt();
            if (offsets[i] < start || offsets[i] >= start + len || (i > 0 && offsets[i] < offsets[i-1]))
                throw new AssertionError(Arrays.toString(offsets));
        }
        if (buf.hasRemaining() || emoji < 0) throw new AssertionError(text);
        boolean ok = offsets[emoji] == left && offsets[emoji + 1] == right;
        calls++;
        if (ok) good++;
        if (prefix.isEmpty() && size == 71.5f)
            out.println(marked + "\t" + left + ".." + right + "\t" + offsets[emoji] + ".." + offsets[emoji+1]);
    }

    void run() throws Exception {
        Class<?> cls = Class.forName("exact.android.Tier2Shaper");
        bridge = cls.getConstructor().newInstance();
        method = cls.getMethod("shapeRun", String.class, int.class, int.class, String.class,
                               float.class, int.class, boolean.class, String.class);
        out.println("API " + Build.VERSION.SDK_INT + " " + Build.ID + " " + Locale.getDefault());
        out.println("marked source\texpected UTF-16\treturned UTF-16");
        String[] labels = {"Café [🌱] ", "Route [📍] east", "[🌱] North bank", "South bank [🌱]",
            "A[🌱]B", "Field [📷] photos", "Route [👩‍🔬] east", "A[👩🏽‍🚀]B", "A[🇯🇵]B", "Camp [🏕️] open",
            "Family [👨‍👩‍👧‍👦] here", "OK [👍🏿] now", "Café [🌱] ready", "川 [🌊] 岸",
            "מים [🌊] מים", "ماء [🌊] نقي", "नदी [🌊] पानी", "office [📍] east", "fi[🌱]xx", "क्षि [🌊] है",
            "[🌱]กำ", "กำ[🌱]X", "A[🌱]\u200Bz", "[🌱]\u200B", "A[🌱]\u2060B", "[🥕]\u200ELabel",
            "abc\u200B[🌱] d", "[🌱]สวัสดี", "[🌱]किंतु", "[🌈]ä̃x"};
        for (String s : labels) for (float size : new float[]{16f, 35.5f, 66f, 71.5f}) {
            compare(s, "", "", size);
            compare(s, "文 🌻 ", " 🌳.", size);
        }
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        for (String text : new String[]{"Café", "ffi", "Café · 川 · מים", "a\u0301", "🌱🌊📍", "abc", "नदी", "مرحبا"})
            for (boolean rtl : new boolean[]{false, true})
                digest.update(shape(text, 0, text.length(), 71.5f, rtl));
        for (String text : labels) digest.update(shape(text, 0, text.length(), 66f, true));
        out.println("controls " + android.util.Base64.encodeToString(digest.digest(), android.util.Base64.NO_WRAP));
        out.println("complete " + good + "/" + calls);
    }

    @Override public void onCreate(android.os.Bundle args) { start(); }
    @Override public void onStart() {
        android.os.Bundle result = new android.os.Bundle();
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        out = new PrintStream(data);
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
}
