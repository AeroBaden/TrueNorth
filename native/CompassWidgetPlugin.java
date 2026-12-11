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
 * Sends the current heading to every placed widget and starts the live
 * compass service. Does nothing when no widget exists.
 */
@CapacitorPlugin(name = "CompassWidget")
public class CompassWidgetPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Context context = getContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CompassWidgetProvider.class));
        if (ids.length > 0) {
            CompassWidgetService.start(context);
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        CompassWidgetService.stop(getContext());
        call.resolve();
    }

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
        if (ids.length > 0) {
            // The widget may have been added while the app was already open,
            // so start the live service on the next heading push.
            CompassWidgetService.start(context);
        }

        result.put("updated", ids.length);
        call.resolve(result);
    }
}
