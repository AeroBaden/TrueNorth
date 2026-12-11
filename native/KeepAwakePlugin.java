package com.truenorth.app;

import android.app.Activity;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Keeps the display awake with FLAG_KEEP_SCREEN_ON. No WAKE_LOCK permission.
 */
@CapacitorPlugin(name = "KeepAwake")
public class KeepAwakePlugin extends Plugin {

    private boolean enabled = false;

    @PluginMethod
    public void set(PluginCall call) {
        Boolean requested = call.getBoolean("on", Boolean.FALSE);
        boolean on = requested != null && requested;
        enabled = on;
        apply(on);
        JSObject result = new JSObject();
        result.put("on", on);
        call.resolve(result);
    }

    @Override
    protected void handleOnDestroy() {
        enabled = false;
        apply(false);
        super.handleOnDestroy();
    }

    private void apply(final boolean on) {
        final Activity activity = getActivity();
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            if (on) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }
}
