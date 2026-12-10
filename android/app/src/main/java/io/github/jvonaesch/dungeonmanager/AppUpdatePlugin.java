package io.github.jvonaesch.dungeonmanager;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Updates the app from a GitHub release: reports the installed version, downloads a new APK into the app's cache
 * (checking its SHA-256, with hard time limits) and installs it through Android's PackageInstaller session API,
 * which reports success or the exact failure as installStatus events. Android itself only installs it over this
 * app when it is signed with the same key. The web side is src/app/pwa/apkUpdate.ts.
 * See docs/setup/Auto Updates.md#Android
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String STATUS_ACTION = "io.github.jvonaesch.dungeonmanager.INSTALL_STATUS";
    /** A connection that doesn't answer, or a read that gets no data, fails after these. */
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 20_000;
    /** The whole download fails after this, even if data keeps trickling in. */
    private static final long DOWNLOAD_DEADLINE_MS = 5 * 60_000;

    private BroadcastReceiver statusReceiver;

    private File apkFile() {
        File dir = new File(getContext().getCacheDir(), "updates");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        return new File(dir, "update.apk");
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @Override
    public void load() {
        // PackageInstaller reports each install step to this receiver (through the PendingIntent in install()).
        statusReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                onInstallStatus(intent);
            }
        };
        ContextCompat.registerReceiver(getContext(), statusReceiver, new IntentFilter(STATUS_ACTION), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        if (statusReceiver != null) getContext().unregisterReceiver(statusReceiver);
        statusReceiver = null;
    }

    @PluginMethod
    public void getInfo(PluginCall call) {
        Context context = getContext();
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            JSObject result = new JSObject();
            result.put("versionName", info.versionName);
            result.put("canInstall", canInstall());
            call.resolve(result);
        } catch (PackageManager.NameNotFoundException e) {
            call.reject("Could not read the app version", e);
        }
    }

    /** Downloads `url` (https only) to the cache; checks `sha256` (hex) when given. Fires downloadProgress events. */
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String expected = call.getString("sha256");
        if (url == null || !url.startsWith("https://")) {
            call.reject("An https URL is needed");
            return;
        }
        new Thread(() -> {
            File file = apkFile();
            HttpURLConnection connection = null;
            long deadline = System.currentTimeMillis() + DOWNLOAD_DEADLINE_MS;
            try {
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setInstanceFollowRedirects(true); // GitHub redirects release downloads to its file host
                connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                connection.setReadTimeout(READ_TIMEOUT_MS);
                if (connection.getResponseCode() != 200) throw new IOException("GitHub answered HTTP " + connection.getResponseCode());
                long total = connection.getContentLengthLong();
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(file)) {
                    byte[] buffer = new byte[64 * 1024];
                    long received = 0;
                    long lastReport = -1;
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        if (System.currentTimeMillis() > deadline) throw new IOException("The download took longer than 5 minutes");
                        out.write(buffer, 0, n);
                        digest.update(buffer, 0, n);
                        received += n;
                        if (received - lastReport > 256 * 1024 || received == total) {
                            lastReport = received;
                            JSObject progress = new JSObject();
                            progress.put("received", received);
                            progress.put("total", total);
                            notifyListeners("downloadProgress", progress);
                        }
                    }
                    if (total > 0 && received != total) throw new IOException("The download stopped early");
                }
                if (expected != null && !expected.isEmpty()) {
                    StringBuilder hex = new StringBuilder();
                    for (byte b : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
                    if (!hex.toString().equals(expected.toLowerCase(Locale.ROOT))) {
                        //noinspection ResultOfMethodCallIgnored
                        file.delete();
                        throw new IOException("The download does not match the release's checksum");
                    }
                }
                call.resolve();
            } catch (SocketTimeoutException e) {
                call.reject("The connection timed out (no data for 20 seconds)", e);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Download failed", e);
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    /**
     * Hands the downloaded APK to PackageInstaller. Without the "install unknown apps" permission it opens that
     * setting instead and resolves { started: false }: the user allows it and taps Install again. Otherwise it resolves
     * { started: true } once the session is committed; the outcome follows as installStatus events.
     */
    @PluginMethod
    public void install(PluginCall call) {
        Context context = getContext();
        File file = apkFile();
        JSObject result = new JSObject();
        if (!file.exists()) {
            call.reject("Nothing downloaded");
            return;
        }
        if (!canInstall()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.getPackageName()));
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(settings);
            result.put("started", false);
            call.resolve(result);
            return;
        }
        new Thread(() -> {
            PackageInstaller installer = context.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(context.getPackageName());
            params.setSize(file.length());
            int sessionId = -1;
            try {
                sessionId = installer.createSession(params);
                try (PackageInstaller.Session session = installer.openSession(sessionId)) {
                    try (InputStream in = new FileInputStream(file); OutputStream out = session.openWrite("update.apk", 0, file.length())) {
                        byte[] buffer = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                        session.fsync(out);
                    }
                    Intent status = new Intent(STATUS_ACTION).setPackage(context.getPackageName());
                    // Mutable: PackageInstaller fills in the status extras.
                    int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
                    PendingIntent pending = PendingIntent.getBroadcast(context, sessionId, status, flags);
                    session.commit(pending.getIntentSender());
                }
                result.put("started", true);
                call.resolve(result);
            } catch (Exception e) {
                if (sessionId != -1) {
                    try {
                        installer.abandonSession(sessionId);
                    } catch (Exception ignored) {
                        // already gone
                    }
                }
                call.reject("Could not start the install: " + (e.getMessage() != null ? e.getMessage() : e), e);
            }
        }).start();
    }

    /** One step of an install: Android needs the user's confirmation, or it succeeded or failed. */
    private void onInstallStatus(Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        String message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        JSObject event = new JSObject();
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(confirm);
            }
            event.put("status", "confirm");
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            event.put("status", "success");
        } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
            event.put("status", "cancelled");
        } else {
            event.put("status", "failure");
            event.put("message", describeFailure(status, message));
        }
        notifyListeners("installStatus", event);
    }

    private static String describeFailure(int status, String message) {
        String reason;
        switch (status) {
            case PackageInstaller.STATUS_FAILURE_CONFLICT:
                reason = "it is signed with a different key than the installed app (uninstall once, then install the new APK)";
                break;
            case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE:
                reason = "it is not compatible with this device";
                break;
            case PackageInstaller.STATUS_FAILURE_INVALID:
                reason = "the APK is invalid";
                break;
            case PackageInstaller.STATUS_FAILURE_STORAGE:
                reason = "there is not enough storage";
                break;
            case PackageInstaller.STATUS_FAILURE_BLOCKED:
                reason = "the install was blocked (e.g. by Play Protect or a device policy)";
                break;
            default:
                reason = "the install failed";
        }
        return message != null && !message.isEmpty() ? reason + " (" + message + ")" : reason;
    }
}
