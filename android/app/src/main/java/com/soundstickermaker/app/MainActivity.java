package com.soundstickermaker.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    @Override
    protected void attachBaseContext(Context newBase) {
        // The editor is dark whatever the phone's setting. Saying so here, before anything is drawn, keeps system
        // dialogs dark and makes Capacitor's SystemBars plugin choose light status and navigation bar icons.
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_YES);
        super.attachBaseContext(newBase);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Must come before super.onCreate, which builds the bridge with the plugins known at that moment.
        registerPlugin(StickerExportPlugin.class);
        super.onCreate(savedInstanceState);

        // Transparent bars with light icons, drawn over the app's own dark background.
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));

        if (bridge != null && bridge.getWebView() != null) {
            // A WebView is white until its page has drawn; paint it the page's colour so nothing flashes.
            bridge.getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.app_background));

            // Android draws a grey "play" picture over any video that is not playing. The editor shows the video's
            // own picture there, so that placeholder becomes a single see-through dot.
            bridge
                .getWebView()
                .setWebChromeClient(
                    new BridgeWebChromeClient(bridge) {
                        @Override
                        public Bitmap getDefaultVideoPoster() {
                            return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
                        }
                    }
                );
        }
    }
}
