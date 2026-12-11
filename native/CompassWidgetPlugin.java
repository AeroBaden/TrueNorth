package com.truenorth.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Sends the current heading to every placed widget. Does nothing when no
 * widget exists.
 */
@CapacitorPlugin(name = "CompassWidget")
public class CompassWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        Double heading = call.getDouble("heading");
        JSObject result = new JSObject();

        if (heading == null || heading.isNaN()) {
            result.put("updated", 0);
            call.resolve(result);
            return;
        }

        Context context = getContext();
        SharedPreferences prefs =
            context.getSharedPreferences(CompassWidgetProvider.PREFS, Context.MODE_PRIVATE);
        prefs
            .edit()
            .putFloat(CompassWidgetProvider.KEY_HEADING, heading.floatValue())
            .apply();

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CompassWidgetProvider.class));
        for (int id : ids) {
            RemoteViews views = CompassWidgetProvider.buildViews(context);
            manager.updateAppWidget(id, views);
        }

        result.put("updated", ids.length);
        call.resolve(result);
    }
}
