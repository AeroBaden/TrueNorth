package com.truenorth.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import android.widget.RemoteViews;

/**
 * Keeps the home screen widget live: reads the rotation sensor and redraws the
 * compass rose about twice a second. Runs as a foreground service so Android
 * does not kill it while the app is closed.
 */
public class CompassWidgetService extends Service implements SensorEventListener {

    static final String CHANNEL_ID = "truenorth_widget";
    private static final int NOTIFICATION_ID = 4211;
    private static final long PUSH_MS = 500;
    private static final float MIN_TURN_DEG = 2f;

    private SensorManager sensors;
    private AppWidgetManager widgets;
    private float[] gravity;
    private float heading = Float.NaN;
    private float drawnHeading = Float.NaN;
    private long lastPush = 0;

    static void start(Context context) {
        Intent intent = new Intent(context, CompassWidgetService.class);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } catch (Exception ignored) {
            // Background start limits: the widget keeps its last heading.
        }
    }

    static void stop(Context context) {
        try {
            context.stopService(new Intent(context, CompassWidgetService.class));
        } catch (Exception ignored) {
            // nothing to stop
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        widgets = AppWidgetManager.getInstance(this);
        createChannel();
        startInForeground();
        sensors = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensors != null) {
            Sensor rotation = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (rotation != null) {
                sensors.registerListener(this, rotation, SensorManager.SENSOR_DELAY_UI);
            } else {
                Sensor accel = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
                Sensor magnetic = sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
                if (accel != null && magnetic != null) {
                    sensors.registerListener(this, accel, SensorManager.SENSOR_DELAY_UI);
                    sensors.registerListener(this, magnetic, SensorManager.SENSOR_DELAY_UI);
                }
            }
        }
        push(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        if (sensors != null) sensors.unregisterListener(this);
        super.onDestroy();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        float degrees;
        if (event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) {
            float[] rotation = new float[9];
            float[] orientation = new float[3];
            SensorManager.getRotationMatrixFromVector(rotation, event.values);
            SensorManager.getOrientation(rotation, orientation);
            degrees = (float) Math.toDegrees(orientation[0]);
        } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            gravity = event.values.clone();
            return;
        } else if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            if (gravity == null) return;
            float[] rotation = new float[9];
            float[] orientation = new float[3];
            if (!SensorManager.getRotationMatrix(rotation, null, gravity, event.values)) return;
            SensorManager.getOrientation(rotation, orientation);
            degrees = (float) Math.toDegrees(orientation[0]);
        } else {
            return;
        }

        degrees = (degrees + 360f) % 360f;
        if (Float.isNaN(heading)) {
            heading = degrees;
        } else {
            heading = (heading + shortest(degrees - heading) * 0.3f + 360f) % 360f;
        }

        long now = SystemClock.elapsedRealtime();
        if (now - lastPush >= PUSH_MS) {
            lastPush = now;
            push(false);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // no action needed
    }

    private void push(boolean force) {
        if (widgets == null || Float.isNaN(heading)) return;
        int[] ids = widgets.getAppWidgetIds(new ComponentName(this, CompassWidgetProvider.class));
        if (ids.length == 0) {
            stopSelf();
            return;
        }

        SharedPreferences prefs = getSharedPreferences(CompassWidgetProvider.PREFS, MODE_PRIVATE);
        prefs.edit().putFloat(CompassWidgetProvider.KEY_HEADING, heading).apply();

        boolean redraw =
            force || Float.isNaN(drawnHeading) || Math.abs(shortest(heading - drawnHeading)) >= MIN_TURN_DEG;
        Bitmap rose = redraw ? CompassWidgetProvider.renderRose(heading) : null;
        for (int id : ids) {
            RemoteViews views = CompassWidgetProvider.buildViews(this, rose);
            widgets.updateAppWidget(id, views);
        }
        if (redraw) drawnHeading = heading;
    }

    private static float shortest(float delta) {
        float value = (delta + 540f) % 360f - 180f;
        return value;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel channel =
            new NotificationChannel(
                CHANNEL_ID,
                getString(R.string.widget_channel),
                NotificationManager.IMPORTANCE_LOW
            );
        channel.setDescription(getString(R.string.widget_channel_desc));
        channel.setShowBadge(false);
        manager.createNotificationChannel(channel);
    }

    private void startInForeground() {
        Intent open = new Intent(this, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending =
            PendingIntent.getActivity(
                this,
                43,
                open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

        Notification.Builder builder =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        Notification notification =
            builder
                .setContentTitle(getString(R.string.widget_notification_title))
                .setContentText(getString(R.string.widget_notification_text))
                .setSmallIcon(R.drawable.ic_tile)
                .setContentIntent(pending)
                .setOngoing(true)
                .setShowWhen(false)
                .build();

        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }
}
