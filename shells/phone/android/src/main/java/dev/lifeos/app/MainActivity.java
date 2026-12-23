package dev.lifeos.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

/**
 * lifeos on the phone (ADR-0069): Capacitor's window on the deployed site (`capacitor.config.json`),
 * and the four things a web view does not do by itself. The band is `Band.java`.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (getBridge() == null) return; // no web view on this phone: Capacitor says so
        WebView web = getBridge().getWebView();

        // 1. Back goes back in the pages, then leaves the app open behind.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (web.canGoBack()) web.goBack();
                else moveTaskToBack(true);
            }
        });

        // 2. The offline page is for no network only: a 404 or a 500 of the site shows as it is.
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse answer) {}
        });

        // 3. A web view drops a download without a word: the phone's browser takes it.
        web.setDownloadListener((url, agent, disposition, type, length) -> {
            if (URLUtil.isNetworkUrl(url)) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        });
    }

    // 4. The sign-in is written to disk when the app is left, not up to half a minute later.
    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
