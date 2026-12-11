package com.truenorth.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.util.Locale;

/**
 * Home screen widget: compass rose plus the last heading the app sent.
 * Without a live heading it shows a dash and stays a shortcut into the app.
 */
public class CompassWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "truenorth_widget";
    static final String KEY_HEADING = "heading";
    private static final int REQUEST_OPEN = 42;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        if (ids == null) return;
        for (int id : ids) {
            manager.updateAppWidget(id, buildViews(context));
        }
    }

    static RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.compass_widget);

        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        float heading = prefs.getFloat(KEY_HEADING, Float.NaN);
        views.setTextViewText(R.id.widget_heading, formatHeading(heading));

        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(
            context,
            REQUEST_OPEN,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pending);

        return views;
    }

    static String formatHeading(float heading) {
        if (Float.isNaN(heading)) return "---\u00b0";
        int deg = Math.round(heading) % 360;
        if (deg < 0) deg += 360;
        return String.format(Locale.US, "%03d\u00b0", deg);
    }
}
