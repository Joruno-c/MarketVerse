package io.github.jorunoc.marketverse.preview;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class CityActivity extends Activity {
    private static final int OPEN = 40, SAVE = 41, MAX = 12 * 1024 * 1024;
    private static final int DARK = Color.rgb(8, 16, 30);
    private FrameLayout frame;
    private WebView web;
    private WebMessagePort incoming;
    private ValueCallback<Uri[]> picker;
    private byte[] pending;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(DARK);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            frame.setFitsSystemWindows(true);
        }
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        launch();
    }

    private void launch() {
        frame.removeAllViews();
        try {
            WebView view = new WebView(this);
            web = view;
            view.setBackgroundColor(DARK);
            WebSettings settings = view.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setSupportMultipleWindows(false);
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            settings.setGeolocationEnabled(false);
            settings.setMediaPlaybackRequiresUserGesture(true);
            view.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
            CookieManager.getInstance().setAcceptCookie(false);
            CookieManager.getInstance().setAcceptThirdPartyCookies(view, false);
            view.setWebViewClient(new LocalClient(this));
            view.setWebChromeClient(new WebChromeClient() {
                @Override public boolean onShowFileChooser(WebView current, ValueCallback<Uri[]> result,
                        FileChooserParams params) {
                    if (web != current || !LocalClient.isHome(current.getUrl()) || picker != null
                            || params.getMode() != FileChooserParams.MODE_OPEN) {
                        result.onReceiveValue(null);
                        return true;
                    }
                    picker = result;
                    Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
                            "text/csv", "application/json", "text/plain", "application/octet-stream",
                            "application/vnd.ms-excel"
                        });
                    try {
                        startActivityForResult(open, OPEN);
                    } catch (RuntimeException unavailable) {
                        finishPicking(null);
                        message("请先启用系统文件选择器。");
                    }
                    return true;
                }
            });
            frame.addView(view, new FrameLayout.LayoutParams(-1, -1));
            view.loadUrl(LocalClient.HOME);
        } catch (IOException | RuntimeException unavailable) {
            recover(web);
        }
    }

    void message(String copy) {
        if (!isDestroyed() && !isFinishing()) Toast.makeText(this, copy, Toast.LENGTH_LONG).show();
    }

    // A one-way channel with an exact target origin. No JavaScript interface,
    // device paths, account credentials or general-purpose network operations.
    void enableFiles(WebView source) {
        if (source != web) return;
        if (incoming != null) incoming.close();
        WebMessagePort[] channel = source.createWebMessageChannel();
        incoming = channel[0];
        incoming.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort port, WebMessage msg) {
                if (port != incoming || web != source || !LocalClient.isHome(source.getUrl())) return;
                if ("city-drawn".equals(msg.getData())) {
                    reportCityFrame(source, port);
                    return;
                }
                offerSave(msg.getData());
            }
        });
        source.postWebMessage(new WebMessage("marketverse-save-1", new WebMessagePort[]{channel[1]}),
            Uri.parse(LocalClient.HOME));
    }

    // The canvas can be painted in the renderer while the Android window
    // still shows the launch artwork. Acknowledge the frame in order:
    // WebView content ready, next draw submitted, then the activity report.
    private void reportCityFrame(WebView source, WebMessagePort port) {
        source.postVisualStateCallback(1L, new WebView.VisualStateCallback() {
            @Override public void onComplete(long id) {
                if (web != source || incoming != port || !source.isAttachedToWindow()) return;
                Runnable drawn = () -> {
                    if (web == source && incoming == port && source.isShown()
                            && !isFinishing() && !isDestroyed()) reportFullyDrawn();
                };
                if (Build.VERSION.SDK_INT >= 29 && source.isHardwareAccelerated()) {
                    source.getViewTreeObserver().registerFrameCommitCallback(() -> source.post(drawn));
                } else {
                    // API 28 and software rendering lack a commit callback.
                    source.postOnAnimation(() -> source.postOnAnimation(drawn));
                }
                source.invalidate();
            }
        });
    }

    private void offerSave(String payload) {
        if (pending != null) { message("请先完成当前保存。"); return; }
        try {
            if (payload == null || payload.length() > MAX * 4 / 3 + 10) throw new IOException();
            int colon = payload.indexOf(':');
            if (colon < 1 || colon > 4) throw new IOException();
            String type = payload.substring(0, colon);
            byte[] bytes = Base64.decode(payload.substring(colon + 1), Base64.NO_WRAP);
            if (bytes.length == 0 || bytes.length > MAX) throw new IOException();
            String mime;
            String ext;
            if ("png".equals(type)) {
                mime = "image/png"; ext = ".png";
                if (bytes.length < 8 || bytes[0] != (byte) 137 || bytes[1] != 80 || bytes[2] != 78
                        || bytes[3] != 71 || bytes[4] != 13 || bytes[5] != 10 || bytes[6] != 26
                        || bytes[7] != 10) throw new IOException();
            } else if ("json".equals(type)) {
                mime = "application/json"; ext = ".marketverse.json";
                JSONObject value = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
                if (bytes.length > 8 * 1024 * 1024 || !value.has("version")
                        || value.optJSONObject("portfolio") == null) throw new IOException();
            } else if ("csv".equals(type)) {
                mime = "text/csv"; ext = ".csv";
                for (byte b : bytes) if (b == 0) throw new IOException();
            } else {
                throw new IOException();
            }
            pending = bytes;
            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime).putExtra(Intent.EXTRA_TITLE, "MarketVerse-" + System.currentTimeMillis() + ext);
            startActivityForResult(save, SAVE);
        } catch (Exception invalid) {
            pending = null;
            message("无法保存，请检查文件格式和系统文件选择器。");
        }
    }

    private void finishPicking(Uri uri) {
        ValueCallback<Uri[]> callback = picker;
        picker = null;
        if (callback != null) callback.onReceiveValue(uri == null ? null : new Uri[]{uri});
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN) finishPicking(uri);
        if (request != SAVE) return;
        byte[] bytes = pending;
        pending = null;
        if (uri == null) return;
        if (bytes == null) {
            message("系统已回收上一次操作，请重新导出文件。");
            return;
        }
        final Uri target = uri;
        new Thread(() -> {
            try (OutputStream file = getContentResolver().openOutputStream(target, "wt")) {
                if (file == null) throw new IOException();
                file.write(bytes);
                file.flush();
            } catch (IOException | RuntimeException error) {
                runOnUiThread(() -> message("未能完成保存，请检查剩余空间和文件夹权限。"));
                return;
            }
            runOnUiThread(() -> message("文件已保存。"));
        }, "city-file").start();
    }

    @Override public void onBackPressed() { back(); }

    private void back() {
        WebView view = web;
        if (view == null) { finish(); return; }
        view.evaluateJavascript("window.marketVerseBack && window.marketVerseBack()", handled -> {
            if (view == web && !"true".equals(handled)) moveTaskToBack(true);
        });
    }

    private void detach() {
        finishPicking(null);
        if (incoming != null) { incoming.close(); incoming = null; }
        WebView old = web;
        web = null;
        if (old != null) {
            frame.removeView(old);
            old.destroy();
        }
    }

    void recover(WebView source) {
        if (source != web || isDestroyed() || isFinishing()) return;
        detach();
        Button retry = new Button(this);
        retry.setText("暂时无法打开市场。请更新 Android 系统 WebView 后点此重试。");
        retry.setOnClickListener(v -> launch());
        frame.addView(retry, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
    }

    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { pending = null; detach(); super.onDestroy(); }
}
