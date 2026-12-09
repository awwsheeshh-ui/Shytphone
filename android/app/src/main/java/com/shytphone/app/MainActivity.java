package com.shytphone.app;

import android.annotation.SuppressLint;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Build;
import android.os.Environment;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        root.setBackgroundColor(Color.parseColor("#11131B"));

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        webView.setBackgroundColor(Color.parseColor("#11131B"));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);

        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new ShytphoneBridge(), "ShytphoneNative");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return false;
            }
        });

        root.addView(webView);
        setContentView(root);
        webView.loadUrl("file:///android_asset/index.html");
        dispatchShytLyfTodoIntent(getIntent());
    }


    private void dispatchShytLyfTodoIntent(Intent intent) {
        if (intent == null || !intent.getBooleanExtra("open_shytlyf_todo", false)) return;
        final String ready = "(function(){return typeof window.ShytphoneOpenApp==='function'})()";
        final String open = "(function(){window.ShytphoneOpenApp('shytlyf');setTimeout(function(){window.ShytphoneLyf?.showTab?.('todo')},350)})()";
        webView.postDelayed(new Runnable() {
            int tries = 0;
            @Override public void run() {
                if (webView == null || !intent.getBooleanExtra("open_shytlyf_todo", false)) return;
                webView.evaluateJavascript(ready, result -> {
                    if ("true".equals(result)) {
                        webView.evaluateJavascript(open, null);
                        intent.removeExtra("open_shytlyf_todo");
                    } else if (tries++ < 24) {
                        webView.postDelayed(this, 500L);
                    }
                });
            }
        }, 700L);
    }

    private final class ShytphoneBridge {

        @JavascriptInterface
        public boolean openSheeshNotes() {
            try {
                Intent launch = getPackageManager().getLaunchIntentForPackage("com.awwsheeshh.sheeshsphone");
                if (launch == null) {
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Sheesh's Phone is not installed", Toast.LENGTH_SHORT).show());
                    return false;
                }
                launch.putExtra("open_sheesh_notes", true);
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                startActivity(launch);
                return true;
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not open Sheesh's Phone", Toast.LENGTH_SHORT).show());
                return false;
            }
        }

        @JavascriptInterface
        public boolean captureScreenshot() {
            runOnUiThread(() -> {
                if (webView == null || webView.getWidth() <= 0 || webView.getHeight() <= 0) {
                    Toast.makeText(MainActivity.this, "Screenshot unavailable", Toast.LENGTH_SHORT).show();
                    return;
                }
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                    Toast.makeText(MainActivity.this, "Screenshot saving requires Android 10 or newer", Toast.LENGTH_LONG).show();
                    return;
                }
                Bitmap bitmap = Bitmap.createBitmap(webView.getWidth(), webView.getHeight(), Bitmap.Config.ARGB_8888);
                webView.draw(new Canvas(bitmap));
                String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, "Shytphone-" + stamp + ".png");
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Shytphone");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);
                Uri uri = null;
                try {
                    uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new IllegalStateException("Could not create image");
                    try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                        if (output == null || !bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)) {
                            throw new IllegalStateException("Could not write image");
                        }
                    }
                    ContentValues ready = new ContentValues();
                    ready.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, ready, null, null);
                    Toast.makeText(MainActivity.this, "Screenshot saved to Pictures/Shytphone", Toast.LENGTH_SHORT).show();
                } catch (Exception error) {
                    if (uri != null) getContentResolver().delete(uri, null, null);
                    Toast.makeText(MainActivity.this, "Could not save screenshot", Toast.LENGTH_SHORT).show();
                } finally {
                    bitmap.recycle();
                }
            });
            return true;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        dispatchShytLyfTodoIntent(intent);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
