package com.truenorth.app;

import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Torch control for the Morse SOS signal. Fails soft: when the device has no
 * flash unit the caller gets available=false and can use a white screen instead.
 */
@CapacitorPlugin(name = "Torch")
public class TorchPlugin extends Plugin {

    private CameraManager manager;
    private String cameraId;
    private boolean torchOn = false;

    @PluginMethod
    public void isAvailable(PluginCall call) {
        String id = findCameraId();
        JSObject result = new JSObject();
        result.put("available", id != null);
        call.resolve(result);
    }

    @PluginMethod
    public void set(PluginCall call) {
        Boolean requested = call.getBoolean("on", Boolean.FALSE);
        boolean on = requested != null && requested;
        String id = findCameraId();
        JSObject result = new JSObject();

        if (id == null) {
            result.put("available", false);
            call.resolve(result);
            return;
        }

        try {
            CameraManager cm = cameraManager();
            if (cm == null) throw new IllegalStateException("no camera manager");
            cm.setTorchMode(id, on);
            torchOn = on;
            result.put("available", true);
            result.put("on", on);
            call.resolve(result);
        } catch (Exception error) {
            // Some devices refuse the torch while another app owns the camera.
            torchOn = false;
            result.put("available", false);
            result.put("reason", error.getClass().getSimpleName());
            call.resolve(result);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (torchOn) {
            try {
                CameraManager cm = cameraManager();
                if (cm != null && cameraId != null) cm.setTorchMode(cameraId, false);
            } catch (Exception ignored) {
                // Nothing left to do when the activity goes away.
            }
            torchOn = false;
        }
        super.handleOnDestroy();
    }

    private CameraManager cameraManager() {
        if (manager == null) {
            manager = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
        }
        return manager;
    }

    private boolean hasFlashFeature() {
        return getContext()
            .getPackageManager()
            .hasSystemFeature(PackageManager.FEATURE_CAMERA_FLASH);
    }

    private String findCameraId() {
        if (cameraId != null) return cameraId;
        if (!hasFlashFeature()) return null;
        CameraManager cm = cameraManager();
        if (cm == null) return null;

        String fallback = null;
        try {
            for (String id : cm.getCameraIdList()) {
                CameraCharacteristics traits = cm.getCameraCharacteristics(id);
                Boolean flash = traits.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (flash == null || !flash) continue;
                Integer facing = traits.get(CameraCharacteristics.LENS_FACING);
                if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) {
                    cameraId = id;
                    return id;
                }
                if (fallback == null) fallback = id;
            }
        } catch (Exception error) {
            return null;
        }

        cameraId = fallback;
        return fallback;
    }
}
