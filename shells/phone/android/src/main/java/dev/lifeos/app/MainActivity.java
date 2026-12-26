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
 * and the six things a web view does not do by itself. The band is `Band.java`, the ring `Ring.java`.
 */
public class MainActivity extends BridgeActivity {

    /** Only the pages' files go, and come again from the site; the day's store is not among them. */
    private static final String MEND =
        "caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('oggi-')).map(n=>caches.delete(n))))" +
        ".finally(()=>location.replace('/oggi'))";
    private boolean mended;
    private boolean mending;

    @Override
    protected void onCreate(Bundle state) {
        // Started again by Android, or from the recent apps: the tap in its intent is an old one.
        boolean old = state != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (old) Ring.forget(getIntent());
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

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (!mending || !url.startsWith(getBridge().getServerUrl())) return;
                mending = false;
                view.evaluateJavascript(MEND, null);
            }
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

    // 6. The files Oggi opens from can be cut by a phone that dies as they are written: the page
    // then fails with the network there too, and Android calls nothing of ours (seen 26 Dec). So it
    // is looked at a moment after each opening; from another page of the site the files are taken
    // away, and Oggi comes anew.
    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() == null) return;
        WebView web = getBridge().getWebView();
        web.postDelayed(
            () -> web.evaluateJavascript("location.protocol", (at) -> {
                if (mended || !at.contains("chrome-error")) return;
                mended = mending = true; // once: were it something else, it stays said
                web.loadUrl(getBridge().getServerUrl() + "/profilo");
            }),
            3000
        );
    }

    // 5. A tap on the ring opens its page, unless it is the one shown. Capacitor calls this at the
    // app's start too, just after it asked for the first page: this one then takes its place.
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (getBridge() == null || intent == null) return;
        String path = Ring.asked(intent);
        if (path == null) return;
        Ring.forget(intent);
        WebView web = getBridge().getWebView();
        Uri shown = web.getUrl() == null ? Uri.EMPTY : Uri.parse(web.getUrl());
        Uri site = Uri.parse(getBridge().getServerUrl());
        boolean here = path.equals(shown.getEncodedPath()) && site.getAuthority().equals(shown.getAuthority());
        if (!here) web.loadUrl(site.getScheme() + "://" + site.getAuthority() + path);
    }
}
