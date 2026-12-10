package io.github.jvonaesch.dungeonmanager;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Updates the app from a GitHub release: reports the installed version, downloads a new APK into the app's cache
 * (checking its SHA-256) and opens Android's package installer on it. Android itself only installs it over this
 * app when it is signed with the same key. The web side is src/app/pwa/apkUpdate.ts.
 * See docs/setup/Auto Updates.md#Android
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String APK_MIME = "application/vnd.android.package-archive";

    private File apkFile() {
        File dir = new File(getContext().getCacheDir(), "updates");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        return new File(dir, "update.apk");
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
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
            try {
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setInstanceFollowRedirects(true); // GitHub redirects release downloads to its file host
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                if (connection.getResponseCode() != 200) throw new IOException("HTTP " + connection.getResponseCode());
                long total = connection.getContentLengthLong();
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(file)) {
                    byte[] buffer = new byte[64 * 1024];
                    long received = 0;
                    long lastReport = 0;
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        out.write(buffer, 0, n);
                        digest.update(buffer, 0, n);
                        received += n;
                        if (received - lastReport > 512 * 1024 || received == total) {
                            lastReport = received;
                            JSObject progress = new JSObject();
                            progress.put("received", received);
                            progress.put("total", total);
                            notifyListeners("downloadProgress", progress);
                        }
                    }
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
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Download failed", e);
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    /**
     * Opens the package installer on the downloaded APK. Without the "install unknown apps" permission it opens that
     * setting instead and resolves { started: false }: the user allows it and taps Install again.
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
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, APK_MIME);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
        result.put("started", true);
        call.resolve(result);
    }
}
