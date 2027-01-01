package io.github.jorunoc.marketverse.preview;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

final class LocalClient extends WebViewClient {
    private static final Pattern ENTRY = Pattern.compile("[A-Za-z0-9/_.-]{1,150}");
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/";
    private final CityActivity owner;
    private final AssetManager assets;
    private final Set<String> pages;
    private final Set<String> routes;
    private final Endpoints.Directories directories = new Endpoints.Directories();

    LocalClient(CityActivity activity) throws IOException {
        owner = activity;
        assets = activity.getAssets();
        pages = loadList("assets.txt");
        routes = loadList("routes.txt");
        if (!pages.contains("index.html") || !pages.contains("boot.js") || routes.size() < 1500)
            throw new IOException("Missing catalogue");
    }

    private Set<String> loadList(String file) throws IOException {
        Set<String> result = new HashSet<>();
        try (BufferedReader stream = new BufferedReader(
                new InputStreamReader(assets.open(file), StandardCharsets.UTF_8))) {
            String line;
            while ((line = stream.readLine()) != null) {
                if (line.contains("..") || !ENTRY.matcher(line).matches() || !result.add(line))
                    throw new IOException("Invalid catalogue");
            }
        }
        return result;
    }

    private static String path(Uri uri) {
        if (uri == null || !"https".equals(uri.getScheme()) || !HOST.equals(uri.getEncodedAuthority())
                || uri.getEncodedQuery() != null) return null;
        String value = uri.getEncodedPath();
        if (value == null || !value.startsWith("/") || value.contains("%")) return null;
        return value.substring(1);
    }

    static boolean isHome(String url) {
        if (url == null) return false;
        String name = path(Uri.parse(url));
        return "".equals(name) || "index.html".equals(name);
    }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (request.isForMainFrame() && "GET".equals(request.getMethod())
                && isHome(request.getUrl().toString())) return false;
        if (request.hasGesture()) owner.message("手机预览仅在应用内浏览，外部链接未打开。");
        return true;
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String name = path(request.getUrl());
        if (name == null || !"GET".equals(request.getMethod())) return Feeds.unavailable(403);
        if (request.isForMainFrame() && !isHome(request.getUrl().toString())) return Feeds.unavailable(403);
        if (name.isEmpty()) name = "index.html";
        if (name.startsWith("__feed/") && !request.isForMainFrame())
            return Feeds.read(Endpoints.find(routes, name.substring(7),
                    System.currentTimeMillis() / 1000, directories), directories);
        if (!pages.contains(name)) return Feeds.unavailable(404);
        try {
            return Feeds.response(200, mime(name), null, assets.open("web/" + name));
        } catch (IOException failure) {
            return Feeds.unavailable(404);
        }
    }

    private static String mime(String name) {
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js")) return "text/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".webp")) return "image/webp";
        if (name.endsWith(".svg")) return "image/svg+xml";
        return "text/plain";
    }

    @Override public void onPageFinished(WebView view, String url) {
        if (isHome(url) && isHome(view.getUrl())) owner.enableFiles(view);
    }

    @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail cause) {
        owner.recover(view);
        return true;
    }

    @Override public void onReceivedError(WebView view, WebResourceRequest request,
            android.webkit.WebResourceError error) {
        if (request.isForMainFrame()) owner.recover(view);
    }
}
