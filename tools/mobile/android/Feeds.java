package io.github.jorunoc.marketverse.preview;

import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Semaphore;
import javax.net.ssl.HttpsURLConnection;

final class Feeds {
    private static final Semaphore outstanding = new Semaphore(4);

    static WebResourceResponse response(int code, String mime, String retry, InputStream body) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        headers.put("Referrer-Policy", "no-referrer");
        if (retry != null && retry.matches("[0-9]{1,10}|[A-Za-z]{3}, [0-9]{2} [A-Za-z]{3} [0-9]{4} [0-9:]{8} GMT"))
            headers.put("Retry-After", retry);
        return new WebResourceResponse(mime, mime.startsWith("text/") ? "UTF-8" : null,
            code, code == 200 ? "OK" : "Unavailable", headers, body);
    }

    static WebResourceResponse unavailable(int code) {
        return response(code, "application/json", null, new ByteArrayInputStream(new byte[0]));
    }

    static WebResourceResponse read(Endpoints endpoint) {
        if (endpoint == null) return unavailable(403);
        if (!outstanding.tryAcquire()) return unavailable(429);
        HttpsURLConnection connection = null;
        try {
            URL url = new URL(endpoint.address);
            connection = (HttpsURLConnection) url.openConnection();
            connection.setUseCaches(false);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(6000);
            connection.setReadTimeout(7000);
            connection.setRequestProperty("Accept", endpoint.mime);
            connection.setRequestProperty("Accept-Encoding", "identity");
            connection.setRequestProperty("User-Agent", "MarketVerse-Android/2");
            long start = System.nanoTime();
            int code = connection.getResponseCode();
            String retry = connection.getHeaderField("Retry-After");
            if (code != 200)
                return response(code == 429 ? 429 : 503, "application/json", retry, new ByteArrayInputStream(new byte[0]));
            if (connection.getContentLengthLong() > endpoint.maxBytes) return unavailable(502);
            try (InputStream source = connection.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] block = new byte[8192];
                int n;
                while ((n = source.read(block)) != -1) {
                    if (System.nanoTime() - start > 13000000000L || n > endpoint.maxBytes - out.size())
                        return unavailable(502);
                    out.write(block, 0, n);
                }
                return response(200, endpoint.mime, retry, new ByteArrayInputStream(out.toByteArray()));
            }
        } catch (IOException | RuntimeException ex) {
            return unavailable(503);
        } finally {
            if (connection != null) connection.disconnect();
            outstanding.release();
        }
    }

    private Feeds() {}
}
