package com.soundstickermaker.app;

import android.content.Context;
import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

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

        // A WebView is white until its page has drawn; paint it the page's colour so nothing flashes.
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.app_background));
        }
    }
}
