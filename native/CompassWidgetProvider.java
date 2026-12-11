package com.truenorth.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.widget.RemoteViews;
import java.util.Locale;

/**
 * Home screen widget: a compass rose that turns with the device and the
 * current heading. The rose is drawn as a bitmap because RemoteViews cannot
 * rotate a vector drawable.
 */
public class CompassWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "truenorth_widget";
    static final String KEY_HEADING = "heading";
    private static final int REQUEST_OPEN = 42;
    static final int ROSE_PX = 192;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        if (ids == null) return;
        for (int id : ids) {
            manager.updateAppWidget(id, buildViews(context));
        }
        CompassWidgetService.start(context);
    }

    @Override
    public void onEnabled(Context context) {
        CompassWidgetService.start(context);
    }

    @Override
    public void onDisabled(Context context) {
        CompassWidgetService.stop(context);
    }

    static RemoteViews buildViews(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        float heading = prefs.getFloat(KEY_HEADING, Float.NaN);
        return buildViews(context, renderRose(heading));
    }

    static RemoteViews buildViews(Context context, Bitmap rose) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.compass_widget);

        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        float heading = prefs.getFloat(KEY_HEADING, Float.NaN);
        views.setTextViewText(R.id.widget_heading, formatHeading(heading));
        views.setTextViewText(
            R.id.widget_hint,
            Float.isNaN(heading) ? context.getString(R.string.widget_start) : context.getString(R.string.widget_ref)
        );
        if (rose != null) {
            views.setImageViewBitmap(R.id.widget_rose, rose);
        }

        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending =
            PendingIntent.getActivity(
                context,
                REQUEST_OPEN,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
        views.setOnClickPendingIntent(R.id.widget_root, pending);

        return views;
    }

    /** Draws the compass card, turned so that the current heading is at the top. */
    static Bitmap renderRose(float heading) {
        int size = ROSE_PX;
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float cx = size / 2f;
        float cy = size / 2f;
        float radius = size * 0.455f;
        float degrees = Float.isNaN(heading) ? 0f : heading;

        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(size * 0.012f);
        paint.setColor(0xFF3F3F46);
        canvas.drawCircle(cx, cy, radius, paint);

        canvas.save();
        canvas.rotate(-degrees, cx, cy);

        for (int deg = 0; deg < 360; deg += 10) {
            boolean major = deg % 30 == 0;
            float length = size * (major ? 0.075f : 0.045f);
            paint.setColor(major ? 0xFFE8EEF3 : 0xFF71717A);
            paint.setStrokeWidth(size * (major ? 0.014f : 0.009f));
            double rad = Math.toRadians(deg - 90);
            float cos = (float) Math.cos(rad);
            float sin = (float) Math.sin(rad);
            canvas.drawLine(
                cx + cos * (radius - length),
                cy + sin * (radius - length),
                cx + cos * radius,
                cy + sin * radius,
                paint
            );
        }

        paint.setStyle(Paint.Style.FILL);
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setTextSize(size * 0.105f);
        paint.setFakeBoldText(true);
        String[] letters = { "N", "E", "S", "W" };
        for (int i = 0; i < letters.length; i++) {
            paint.setColor(i == 0 ? 0xFFFF3B3B : 0xFFE8EEF3);
            double rad = Math.toRadians(i * 90 - 90);
            float x = cx + (float) Math.cos(rad) * (radius * 0.70f);
            float y = cy + (float) Math.sin(rad) * (radius * 0.70f) + size * 0.038f;
            canvas.drawText(letters[i], x, y, paint);
        }

        Path needle = new Path();
        needle.moveTo(cx, cy - radius * 0.52f);
        needle.lineTo(cx + size * 0.032f, cy + size * 0.02f);
        needle.lineTo(cx, cy - size * 0.01f);
        needle.lineTo(cx - size * 0.032f, cy + size * 0.02f);
        needle.close();
        paint.setColor(0xFFFF3B3B);
        canvas.drawPath(needle, paint);

        canvas.restore();

        paint.setStyle(Paint.Style.FILL);
        paint.setColor(0xFFE8EEF3);
        canvas.drawRect(
            cx - size * 0.006f,
            size * 0.005f,
            cx + size * 0.006f,
            size * 0.045f,
            paint
        );

        return bitmap;
    }

    static String formatHeading(float heading) {
        if (Float.isNaN(heading)) return "---\u00b0";
        int deg = Math.round(heading) % 360;
        if (deg < 0) deg += 360;
        return String.format(Locale.US, "%03d\u00b0", deg);
    }
}
