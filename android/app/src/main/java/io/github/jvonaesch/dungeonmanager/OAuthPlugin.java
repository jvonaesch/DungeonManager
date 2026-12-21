package io.github.jvonaesch.dungeonmanager;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The OAuth login (Spotify) of an extension: opens the provider's https login page in the system browser, and passes
 * the answer on when the browser opens this app through its deep link (io.github.jvonaesch.dungeonmanager://oauth?…,
 * reached from the page public/oauth-callback.html). The web side is src/features/oauth/oauth.ts.
 * See docs/concepts/OAuth Login.md
 */
@CapacitorPlugin(name = "OAuth")
public class OAuthPlugin extends Plugin {

    private static final String SCHEME = "io.github.jvonaesch.dungeonmanager";

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Only https addresses can be opened");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No browser could be opened");
        }
    }

    /** The browser opened the app's deep link (the app is running: launchMode singleTask delivers it here). */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        Uri data = intent == null ? null : intent.getData();
        if (data != null && SCHEME.equals(data.getScheme())) {
            JSObject payload = new JSObject();
            payload.put("url", data.toString());
            notifyListeners("oauth", payload);
        }
    }
}
