package dev.lifeos.app;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteDatabaseCorruptException;
import android.database.sqlite.SQLiteException;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract.Document;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Iterator;
import java.util.function.Consumer;
import org.json.JSONObject;

/**
 * The hand that reads the band (W-233): Gadgetbridge's file, chosen once, read here and handed to
 * the page as rows; and the two things Gadgetbridge can be asked, by its own intents
 * (gadgetbridge.org/internals/automations/intents). The page's side is
 * `packages/app/src/device/band.ts`.
 *
 * Every trouble is an answer, {ok: false, reason}, never a crash. Nothing here uses the network.
 * Who may call: only pages of `server.url`, in the main frame; the web view itself checks it
 * (Capacitor's MessageHandler, `addWebMessageListener` with that origin; the only other origin is
 * our own offline page).
 */
@CapacitorPlugin(name = "Band")
public class Band extends Plugin {

    private static final String GB = "nodomain.freeyourgadget.gadgetbridge";
    /** Its release and its two nightly builds: other names, the same intents. The manifest lists them. */
    private static final String[] APPS = { GB, GB + ".nightly", GB + ".nightly_nopebble" };
    /** Its own pause for a file the band does not send is 5 s; a whole night is a few files. */
    private static final long SYNC_LIMIT_MS = 20_000;
    private static final long WRITE_LIMIT_MS = 20_000;

    // ---- the file, chosen once ----

    @PluginMethod
    public void choose(PluginCall call) {
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"); // Android knows no type for .db
        startActivityForResult(call, pick, "chosen");
    }

    @ActivityCallback
    private void chosen(PluginCall call, ActivityResult result) {
        Uri file = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || file == null) {
            if (call != null) no(call, "cancelled");
            return;
        }
        try {
            ContentResolver files = getContext().getContentResolver();
            files.takePersistableUriPermission(file, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String before = kept().getString("file", null);
            kept().edit().putString("file", file.toString()).commit();
            if (before != null && !before.equals(file.toString())) {
                try {
                    files.releasePersistableUriPermission(Uri.parse(before), Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } catch (SecurityException gone) {
                    // Android had dropped it already.
                }
            }
            // The call is null when Android stopped the app behind the picker: the choice is kept.
            if (call != null) call.resolve(about(file).put("ok", true));
        } catch (RuntimeException e) {
            if (call != null) no(call, "refused");
        }
    }

    // ---- its rows ----

    /** {queries: {name: "select …"}} → {ok, name, size, at, ms: {copy, check, read}, lists}. */
    @PluginMethod
    public void rows(PluginCall call) {
        String chosen = kept().getString("file", null);
        if (chosen == null) {
            no(call, "none");
            return;
        }
        File copy = new File(getContext().getCacheDir(), "band.db");
        try {
            Uri file = Uri.parse(chosen);
            JSObject out = about(file);
            long start = SystemClock.elapsedRealtime();
            copyTo(file, copy);
            long copied = SystemClock.elapsedRealtime();
            // An empty file is a good, empty database to SQLite: here it is one cut at its start.
            if (copy.length() == 0) throw new SQLiteDatabaseCorruptException("empty");
            // The error handler does nothing: Android's own would delete the file.
            int how = SQLiteDatabase.OPEN_READONLY | SQLiteDatabase.NO_LOCALIZED_COLLATORS;
            try (SQLiteDatabase db = SQLiteDatabase.openDatabase(copy.getPath(), null, how, (broken) -> {})) {
                try (Cursor check = db.rawQuery("PRAGMA quick_check(1)", null)) {
                    if (!check.moveToFirst() || !"ok".equals(check.getString(0))) {
                        throw new SQLiteDatabaseCorruptException("quick_check");
                    }
                }
                long checked = SystemClock.elapsedRealtime();
                JSObject lists = new JSObject();
                JSObject queries = call.getObject("queries", new JSObject());
                for (Iterator<String> names = queries.keys(); names.hasNext(); ) {
                    String name = names.next();
                    lists.put(name, list(db, queries.getString(name)));
                }
                long read = SystemClock.elapsedRealtime();
                JSObject ms = new JSObject();
                ms.put("copy", copied - start).put("check", checked - copied).put("read", read - checked);
                call.resolve(out.put("lists", lists).put("ms", ms).put("ok", true));
            }
        } catch (FileNotFoundException | IllegalArgumentException e) {
            no(call, "missing"); // moved or deleted
        } catch (SecurityException e) {
            no(call, "refused"); // Android no longer lets us read it: choose it again
        } catch (SQLiteException e) {
            no(call, "cut"); // half written, or not a database
        } catch (IOException | RuntimeException e) {
            no(call, "unreadable");
        } finally {
            SQLiteDatabase.deleteDatabase(copy); // with what SQLite may have put beside it
        }
    }

    /** One list: its columns' names once, then each row's values. A wrong query is its own answer. */
    private static JSObject list(SQLiteDatabase db, String query) {
        JSObject out = new JSObject();
        try (Cursor c = db.rawQuery(query, null)) {
            JSArray rows = new JSArray();
            while (c.moveToNext()) {
                JSArray row = new JSArray();
                for (int i = 0; i < c.getColumnCount(); i++) row.put(value(c, i));
                rows.put(row);
            }
            out.put("columns", new JSArray(java.util.List.of(c.getColumnNames()))).put("rows", rows);
        } catch (SQLiteDatabaseCorruptException e) {
            throw e;
        } catch (SQLiteException e) {
            out.put("error", e.getMessage()); // «no such column»: this list only
        }
        return out;
    }

    private static Object value(Cursor c, int i) {
        return switch (c.getType(i)) {
            case Cursor.FIELD_TYPE_INTEGER -> c.getLong(i);
            case Cursor.FIELD_TYPE_FLOAT -> c.getDouble(i);
            case Cursor.FIELD_TYPE_STRING -> c.getString(i);
            default -> JSONObject.NULL;
        };
    }

    private void copyTo(Uri file, File copy) throws IOException {
        try (
            InputStream in = getContext().getContentResolver().openInputStream(file);
            OutputStream to = new FileOutputStream(copy)
        ) {
            if (in == null) throw new FileNotFoundException();
            in.transferTo(to);
        }
    }

    /** The file's name, its bytes, and when it was last written (ms), as Android knows them. */
    private JSObject about(Uri file) {
        String[] asked = { Document.COLUMN_DISPLAY_NAME, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED };
        String[] names = { "name", "size", "at" };
        JSObject out = new JSObject();
        try (Cursor c = getContext().getContentResolver().query(file, asked, null, null, null)) {
            boolean there = c != null && c.moveToFirst();
            for (int i = 0; i < asked.length; i++) {
                int at = there ? c.getColumnIndex(asked[i]) : -1;
                out.put(names[i], at < 0 ? JSONObject.NULL : value(c, at));
            }
        }
        return out;
    }

    // ---- what Gadgetbridge can be asked ----

    /** «Fetch from the band», then «write the file»: which of the two it said it did, in how long. */
    @PluginMethod
    public void ask(PluginCall call) {
        String app = gadgetbridge();
        if (app == null) {
            no(call, "absent");
            return;
        }
        JSObject ms = new JSObject();
        JSObject out = new JSObject();
        out.put("ok", true).put("ms", ms);
        long start = SystemClock.elapsedRealtime();
        send(app, "ACTIVITY_SYNC", SYNC_LIMIT_MS, "ACTIVITY_SYNC_FINISH", null, (synced) -> {
            long half = SystemClock.elapsedRealtime();
            out.put("synced", synced);
            ms.put("sync", half - start);
            // Asked even when the fetch gave no answer: what Gadgetbridge already has is worth writing.
            send(app, "TRIGGER_DATABASE_EXPORT", WRITE_LIMIT_MS, "DATABASE_EXPORT_SUCCESS", "DATABASE_EXPORT_FAIL", (wrote) -> {
                ms.put("write", SystemClock.elapsedRealtime() - half);
                call.resolve(out.put("wrote", wrote));
            });
        });
    }

    /**
     * {device, appId, payload} → {ok}: a message for an app on the band, given to Gadgetbridge. It
     * answers nothing to this command, so «ok» is only that it was sent there.
     */
    @PluginMethod
    public void show(PluginCall call) {
        String app = gadgetbridge();
        if (app == null) {
            no(call, "absent");
            return;
        }
        Intent message = new Intent(GB + ".command.SEND_WATCH_APP_MESSAGE").setPackage(app);
        for (String part : new String[] { "device", "appId", "payload" }) message.putExtra(part, call.getString(part));
        getContext().sendBroadcast(message);
        call.resolve(new JSObject().put("ok", true));
    }

    /**
     * One command, and its answer: "yes", "failed", or "silent" after the limit. Silence has many
     * causes that Gadgetbridge does not tell apart: its switch is off, it is not running (it
     * listens only while its service runs), the band is far.
     */
    private void send(String app, String command, long limit, String good, String bad, Consumer<String> then) {
        Context context = getContext().getApplicationContext();
        Handler main = new Handler(Looper.getMainLooper()); // both ends arrive there: only one wins
        BroadcastReceiver ear = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent answer) {
                main.removeCallbacksAndMessages(null);
                context.unregisterReceiver(this);
                then.accept(answer.getAction().endsWith(good) ? "yes" : "failed");
            }
        };
        IntentFilter answers = new IntentFilter(GB + ".action." + good);
        if (bad != null) answers.addAction(GB + ".action." + bad);
        context.registerReceiver(ear, answers, Context.RECEIVER_EXPORTED);
        main.postDelayed(
            () -> {
                context.unregisterReceiver(ear);
                then.accept("silent");
            },
            limit
        );
        context.sendBroadcast(new Intent(GB + ".command." + command).setPackage(app));
    }

    private String gadgetbridge() {
        for (String app : APPS) {
            try {
                getContext().getPackageManager().getPackageInfo(app, 0);
                return app;
            } catch (PackageManager.NameNotFoundException none) {
                // the next name
            }
        }
        return null;
    }

    private SharedPreferences kept() {
        return getContext().getSharedPreferences("band", Context.MODE_PRIVATE);
    }

    private static void no(PluginCall call, String reason) {
        call.resolve(new JSObject().put("ok", false).put("reason", reason));
    }
}
