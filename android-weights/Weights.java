package dev.exact.weightprobe;

import android.app.Activity;
import android.app.Instrumentation;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Bundle;
import java.util.zip.CRC32;

// No Exact code. Draw the same label in Android pixels, trimming only the white margins.
public class Weights extends Instrumentation {
    public void onCreate(Bundle args) { start(); }

    public void onStart() {
        StringBuilder out = new StringBuilder("\nstyle,weight,width,height,ink,crc\n");
        for (boolean italic : new boolean[]{false, true}) {
            for (int w = 100; w <= 900; w += 100) {
                Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
                p.setTypeface(Typeface.create(Typeface.SANS_SERIF, w, italic));
                p.setTextSize(88);
                p.setColor(Color.rgb(18,18,18));
                Bitmap b = Bitmap.createBitmap(720, 160, Bitmap.Config.ARGB_8888);
                b.eraseColor(Color.WHITE);
                new Canvas(b).drawText("North pier", 24, 110, p);
                int l = b.getWidth(), r = 0, t = b.getHeight(), d = 0, ink = 0;
                for (int y = 0; y < b.getHeight(); y++) for (int x = 0; x < b.getWidth(); x++) {
                    int c = b.getPixel(x,y);
                    if (c == Color.WHITE) continue;
                    l = Math.min(l,x); r = Math.max(r,x);
                    t = Math.min(t,y); d = Math.max(d,y);
                    ink += 255 - Color.red(c);
                }
                if (ink == 0 || l == 0 || t == 0 || r == b.getWidth()-1 || d == b.getHeight()-1)
                    throw new AssertionError("empty or clipped");
                CRC32 hash = new CRC32();
                for (int y = t; y <= d; y++) for (int x = l; x <= r; x++) hash.update(Color.red(b.getPixel(x,y)));
                out.append(italic ? "italic" : "upright").append(',').append(w).append(',')
                   .append(r-l+1).append(',').append(d-t+1).append(',').append(ink)
                   .append(',').append(hash.getValue()).append('\n');
                b.recycle();
            }
        }
        Bundle result = new Bundle();
        result.putString("stream", out.toString());
        finish(Activity.RESULT_OK, result);
    }
}
