package com.truenorth.app;

import android.Manifest;
import android.content.Context;
import android.location.GnssStatus;
import android.location.LocationManager;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Offline satellite status from the phone's own GNSS chip.
 * No network access, no extra libraries. Counts are per constellation.
 */
@CapacitorPlugin(
    name = "Gnss",
    permissions = {
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class GnssPlugin extends Plugin {

    private GnssStatus.Callback callback;
    private JSObject latest = emptySnapshot();

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "permissionCallback");
            return;
        }
        register();
        call.resolve(latest);
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        if (getPermissionState("location") == PermissionState.GRANTED) {
            register();
            call.resolve(latest);
            return;
        }
        JSObject denied = new JSObject();
        denied.put("supported", false);
        denied.put("reason", "denied");
        call.resolve(denied);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(latest);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        unregister();
        call.resolve();
    }

    private void register() {
        if (callback != null) return;
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (manager == null) return;

        GnssStatus.Callback next = new GnssStatus.Callback() {
            @Override
            public void onSatelliteStatusChanged(GnssStatus status) {
                latest = snapshot(status);
            }
        };

        try {
            manager.registerGnssStatusCallback(next, new Handler(Looper.getMainLooper()));
            callback = next;
        } catch (SecurityException ignored) {
            callback = null;
        }
    }

    private void unregister() {
        if (callback == null) return;
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        try {
            if (manager != null) manager.unregisterGnssStatusCallback(callback);
        } catch (Exception ignored) {
            // Nothing left to release.
        }
        callback = null;
    }

    private JSObject snapshot(GnssStatus status) {
        int total = status.getSatelliteCount();
        int used = 0;
        int gpsTotal = 0;
        int gpsUsed = 0;
        int glonassTotal = 0;
        int glonassUsed = 0;
        int galileoTotal = 0;
        int galileoUsed = 0;
        int beidouTotal = 0;
        int beidouUsed = 0;
        double cn0Sum = 0;
        int cn0Count = 0;

        for (int i = 0; i < total; i++) {
            boolean inFix = status.usedInFix(i);
            if (inFix) {
                used++;
                float cn0 = status.getCn0DbHz(i);
                if (cn0 > 0) {
                    cn0Sum += cn0;
                    cn0Count++;
                }
            }
            switch (status.getConstellationType(i)) {
                case GnssStatus.CONSTELLATION_GPS:
                    gpsTotal++;
                    if (inFix) gpsUsed++;
                    break;
                case GnssStatus.CONSTELLATION_GLONASS:
                    glonassTotal++;
                    if (inFix) glonassUsed++;
                    break;
                case GnssStatus.CONSTELLATION_GALILEO:
                    galileoTotal++;
                    if (inFix) galileoUsed++;
                    break;
                case GnssStatus.CONSTELLATION_BEIDOU:
                    beidouTotal++;
                    if (inFix) beidouUsed++;
                    break;
                default:
                    break;
            }
        }

        JSObject out = new JSObject();
        out.put("supported", true);
        out.put("total", total);
        out.put("used", used);
        out.put("gpsTotal", gpsTotal);
        out.put("gpsUsed", gpsUsed);
        out.put("glonassTotal", glonassTotal);
        out.put("glonassUsed", glonassUsed);
        out.put("galileoTotal", galileoTotal);
        out.put("galileoUsed", galileoUsed);
        out.put("beidouTotal", beidouTotal);
        out.put("beidouUsed", beidouUsed);
        out.put("avgCn0", cn0Count > 0 ? Math.round((cn0Sum / cn0Count) * 10) / 10.0 : -1);
        return out;
    }

    private JSObject emptySnapshot() {
        JSObject out = new JSObject();
        out.put("supported", true);
        out.put("total", 0);
        out.put("used", 0);
        out.put("gpsTotal", 0);
        out.put("gpsUsed", 0);
        out.put("glonassTotal", 0);
        out.put("glonassUsed", 0);
        out.put("galileoTotal", 0);
        out.put("galileoUsed", 0);
        out.put("beidouTotal", 0);
        out.put("beidouUsed", 0);
        out.put("avgCn0", -1);
        return out;
    }
}
