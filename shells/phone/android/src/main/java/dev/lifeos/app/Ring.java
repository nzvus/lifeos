package dev.lifeos.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The hand that rings at a pausa's end, the screen off and the app shut too (W-281, DT-67): a web
 * view has no web push. One alarm at a time and one notification, the words and the buzz of the
 * site's own push (`shells/web/public/sw.js`). The page's side is `packages/app/src/device/ring.ts`.
 *
 * Every trouble is an answer, {ok: false}, never a crash. Who may call: see `Band.java`.
 *
 * shortcut: a phone turned off in the middle of a pausa forgets the alarm; a receiver of the
 * phone's start, should rings ever be hours away.
 */
@CapacitorPlugin(name = "Ring", permissions = @Permission(alias = "show", strings = Manifest.permission.POST_NOTIFICATIONS))
public class Ring extends Plugin {

    private static final String CHANNEL = "pausa";
    /** The page to open, in the two intents. */
    private static final String URL = "url";
    private static final int SHOWN = 1;
    /** An end this little past when it is asked for rings at once; one older is nobody's any more. */
    private static final long JUST_PAST_MS = 5_000;
    /** One path of the site, with nothing after it: a «?» can turn the app's switches (`start.ts`). */
    private static final String PATH = "/([^/\\\\?#\\s][^\\\\?#\\s]*)?";
    private static final int FLAGS = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    // ---- what the page may ask ----

    /** {endAt, url} → {ok, may}: the ring booked in the place of the one before. */
    @PluginMethod
    public void at(PluginCall call) {
        answer(call, () -> {
            Context c = getContext();
            long endAt = call.getData().optLong("endAt");
            String url = path(call.getString("url"));
            if (url == null) return false;
            long past = System.currentTimeMillis() - endAt;
            if (past > JUST_PAST_MS) return false;
            // Made now: Android's settings show it, and `may` reads it, before the first ring.
            channel(c);
            if (past >= 0) {
                alarms(c).cancel(end(c, url));
                show(c, url);
            } else {
                alarms(c).setAlarmClock(new AlarmManager.AlarmClockInfo(endAt, open(c, url)), end(c, url));
            }
            return true;
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        answer(call, () -> {
            alarms(getContext()).cancel(end(getContext(), "/"));
            shown(getContext()).cancel(SHOWN);
            return true;
        });
    }

    /** Android's own question. Asked whatever was answered before: it knows when not to show it. */
    @PluginMethod
    public void allow(PluginCall call) {
        try {
            if (shown(getContext()).areNotificationsEnabled()) allowed(call);
            else requestPermissionForAlias("show", call, "allowed");
        } catch (RuntimeException e) {
            answer(call, () -> false);
        }
    }

    @PermissionCallback
    private void allowed(PluginCall call) {
        // Null when Android stopped the app behind the question: the answer is kept by Android.
        if (call != null) answer(call, () -> true);
    }

    private interface Doing {
        boolean done();
    }

    private void answer(PluginCall call, Doing what) {
        JSObject out = new JSObject();
        try {
            out.put("ok", what.done()).put("may", may(getContext()));
        } catch (RuntimeException e) {
            out.put("ok", false).put("may", false);
        }
        call.resolve(out);
    }

    // ---- the ring ----

    /** The alarm's end, the app running or not. A late one rings all the same: better than silence. */
    public static class End extends BroadcastReceiver {

        @Override
        public void onReceive(Context c, Intent alarm) {
            String url = asked(alarm);
            show(c, url == null ? "/" : url);
        }
    }

    private static void show(Context c, String url) {
        channel(c);
        shown(c).notify(
            SHOWN,
            new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ring)
                .setColor(c.getColor(R.color.icon))
                .setContentTitle("Pausa finita")
                .setContentText("Tocca per la prossima serie")
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(open(c, url))
                .setAutoCancel(true)
                .build()
        );
    }

    /** Its sound is the phone's own for notifications. Made again it changes nothing the user set. */
    private static void channel(Context c) {
        NotificationChannel it = new NotificationChannel(CHANNEL, "Fine della pausa", NotificationManager.IMPORTANCE_HIGH);
        it.setVibrationPattern(new long[] { 0, 300, 100, 300 }); // the first is a wait
        it.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        shown(c).createNotificationChannel(it);
    }

    /** Whether a ring would be heard: the app may notify, and its channel is not turned off. */
    private static boolean may(Context c) {
        NotificationChannel it = shown(c).getNotificationChannel(CHANNEL);
        return shown(c).areNotificationsEnabled() && (it == null || it.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    // ---- its two intents: one each, so a new one takes the old one's place ----

    private static PendingIntent end(Context c, String url) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, End.class).putExtra(URL, url), FLAGS);
    }

    private static PendingIntent open(Context c, String url) {
        Intent app = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 0, app.putExtra(URL, url), FLAGS);
    }

    /** The page an intent asks for, or null. Any app may send one to `MainActivity`: checked again. */
    static String asked(Intent intent) {
        return path(intent.getStringExtra(URL));
    }

    /** The page of an intent already answered: Android gives the same one to an app it starts again. */
    static void forget(Intent intent) {
        intent.removeExtra(URL);
    }

    private static String path(String url) {
        return url != null && url.matches(PATH) ? url : null;
    }

    private static AlarmManager alarms(Context c) {
        return c.getSystemService(AlarmManager.class);
    }

    private static NotificationManager shown(Context c) {
        return c.getSystemService(NotificationManager.class);
    }
}
