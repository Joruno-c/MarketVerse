package io.github.jorunoc.marketverse.preview.checks;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.io.InputStream;
import java.util.Scanner;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;
import org.json.JSONTokener;

// Separate, temporary instrumentation APK signed alongside an ephemeral
// preview. Nothing from this class is in the user-facing application.
public final class DeviceCheck extends Instrumentation {
    private WebView web;

    @Override public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        start();
    }

    private WebView find(View node) {
        if (node instanceof WebView) return (WebView)node;
        if (node instanceof ViewGroup) {
            ViewGroup children = (ViewGroup)node;
            for (int i = 0; i < children.getChildCount(); i++) {
                WebView found = find(children.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    private String query(String js) throws Exception {
        final String[] response = new String[1];
        CountDownLatch done = new CountDownLatch(1);
        runOnMainSync(() -> web.evaluateJavascript(js, value -> { response[0] = value; done.countDown(); }));
        if (!done.await(15, TimeUnit.SECONDS)) throw new Exception("Timeout");
        return response[0];
    }

    @Override public void onStart() {
        Bundle report = new Bundle();
        int result = Activity.RESULT_CANCELED;
        String stage = "launch";
        try {
            String name = getTargetContext().getPackageName();
            long start = SystemClock.elapsedRealtime();
            Intent intent = new Intent(Intent.ACTION_MAIN)
                .setClassName(name, name + ".CityActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Activity activity = startActivitySync(intent);
            stage = "view";
            runOnMainSync(() -> web = find(activity.getWindow().getDecorView()));
            if (web == null) throw new Exception("Missing view");
            report.putString("engine", WebView.getCurrentWebViewPackage().versionName);
            String script;
            try (InputStream src = getContext().getAssets().open("device-check.js");
                 Scanner reader = new Scanner(src, "UTF-8").useDelimiter("\\A")) {
                script = reader.next();
            }
            stage = "page";
            while (!"true".equals(query("document.readyState==='complete' && !!document.getElementById('root')"))) {
                if (SystemClock.elapsedRealtime() - start > 40000) throw new Exception("Timeout");
                SystemClock.sleep(150);
            }
            query(script + "\n;void 0;");
            stage = "checks";
            String raw;
            do {
                if (SystemClock.elapsedRealtime() - start > 110000) throw new Exception("Timeout");
                SystemClock.sleep(250);
                raw = query("window.__cityResult || null");
            } while (raw == null || "null".equals(raw));
            JSONObject details = new JSONObject((String)new JSONTokener(raw).nextValue());
            report.putString("city", details.toString());
            if (details.getBoolean("ok")) result = Activity.RESULT_OK;
        } catch (Exception error) {
            report.putString("error", stage + " " + error.getClass().getSimpleName());
        }
        finish(result, report);
    }
}
