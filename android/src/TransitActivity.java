package in.aurevia.transit.demo;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** An offline transit demonstrator. The app does not need any Android permissions. */
public final class TransitActivity extends Activity {
    private static final String HOME = "file:///android_asset/index.html";
    private static final Set<String> EXTERNAL = new HashSet<>(Arrays.asList(
        "www.apsrtconline.in", "buspassonline.apsrtconline.in", "www.apsrtclivetrack.com",
        "github.com", "opendatacommons.org"));
    private WebView twin;

    @SuppressWarnings("deprecation")
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        final int cream = 0xfff8f6ef;
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(cream);
        getWindow().setStatusBarColor(cream);
        getWindow().setNavigationBarColor(cream);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        twin = new WebView(this);
        twin.setBackgroundColor(cream);
        root.addView(twin, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        WebSettings settings = twin.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        // Android packaged assets remain available. All other file and network reads are denied.
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        twin.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (HOME.equals(uri.toString())) return false;
                if (req.isForMainFrame() && "https".equals(uri.getScheme()) &&
                    uri.getUserInfo()==null && uri.getPort()==-1 && EXTERNAL.contains(uri.getHost())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException missing) {
                        Toast.makeText(TransitActivity.this, "Open the APSRTC portal in a browser.", Toast.LENGTH_LONG).show();
                    }
                }
                return true;
            }
        });
        twin.loadUrl(HOME);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        // Close a dialogue, return to the results, or exit from Bus finder.
        twin.evaluateJavascript("(function(){const close=document.querySelector('dialog[open] button[aria-label=Close]');"
            + "if(close){close.click();return true;}const home=document.querySelector('nav button');"
            + "if(home&&!home.hasAttribute('aria-current')){home.click();return true;}return false;})()",
            value -> { if (!"true".equals(value) && !isFinishing()) finish(); });
    }

    @Override protected void onDestroy() {
        if (twin != null) {
            ((FrameLayout)twin.getParent()).removeView(twin);
            twin.destroy();
        }
        super.onDestroy();
    }
}
