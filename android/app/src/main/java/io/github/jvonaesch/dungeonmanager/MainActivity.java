package io.github.jvonaesch.dungeonmanager;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/** The app's only screen: a WebView with the web app (dist/). See docs/setup/Android App.md */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // App-local plugins must be registered before the bridge starts.
        registerPlugin(CampaignFolderPlugin.class);
        registerPlugin(AppUpdatePlugin.class);
        registerPlugin(OAuthPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
