package com.randaladams.finalapproach;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * "Check for updates" in Settings: asks GitHub for the latest release, and if it is newer than
 * this build, downloads the APK and opens the system installer. Results go back to the game
 * through a callback (status text as JSON). Runs network work on a background thread.
 */
class Updater {
    interface Sink { void send(String json); }

    static final String REPO = "randaladams/FinalApproach";
    static final String LATEST_API = "https://api.github.com/repos/" + REPO + "/releases/latest";
    static final String APK_URL = "https://github.com/" + REPO + "/releases/latest/download/FinalApproach.apk";

    private final Activity act;
    private final Sink sink;
    private volatile boolean busy = false;

    Updater(Activity act, Sink sink) { this.act = act; this.sink = sink; }

    private static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    int currentBuild() {
        try { return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionCode; }
        catch (Exception e) { return 0; }
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "FinalApproach-FireTV");
        c.setRequestProperty("Accept", "application/vnd.github+json");
        return c;
    }

    /** Look up the newest release. Sends {state:'latest'|'available'|'error', ...}. */
    void check() {
        if (busy) return;
        busy = true;
        new Thread(new Runnable() { public void run() {
            try {
                HttpURLConnection c = open(LATEST_API);
                int code = c.getResponseCode();
                if (code != 200) throw new Exception("GitHub answered " + code);
                InputStream in = c.getInputStream();
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                in.close();
                JSONObject j = new JSONObject(bo.toString("UTF-8"));
                String tag = j.optString("tag_name", "");           // build-24
                int latest = 0;
                try { latest = Integer.parseInt(tag.replaceAll("[^0-9]", "")); } catch (Exception e) { }
                int cur = currentBuild();
                long size = 0;
                org.json.JSONArray assets = j.optJSONArray("assets");
                if (assets != null) for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.getJSONObject(i);
                    if (a.optString("name").endsWith(".apk")) size = a.optLong("size", 0);
                }
                if (latest > cur) sink.send("{\"state\":\"available\",\"latest\":" + latest + ",\"current\":" + cur + ",\"size\":" + size + "}");
                else sink.send("{\"state\":\"latest\",\"latest\":" + latest + ",\"current\":" + cur + "}");
            } catch (Exception e) {
                sink.send("{\"state\":\"error\",\"message\":" + q(friendly(e)) + "}");
            } finally { busy = false; }
        }}).start();
    }

    /** Download the latest APK and open the installer. Sends progress, then 'installing' or 'error'. */
    void install() {
        if (busy) return;
        // Android 8+: this app needs the "install unknown apps" permission first
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            sink.send("{\"state\":\"permission\"}");
            try {
                act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName())));
            } catch (Exception e) { }
            return;
        }
        busy = true;
        new Thread(new Runnable() { public void run() {
            File out = new File(act.getCacheDir(), "update.apk");
            try {
                HttpURLConnection c = open(APK_URL);
                c.setRequestProperty("Accept", "application/octet-stream");
                int code = c.getResponseCode();
                if (code != 200) throw new Exception("Download failed (" + code + ")");
                long total = c.getContentLength();
                InputStream in = c.getInputStream();
                OutputStream os = new FileOutputStream(out);
                byte[] buf = new byte[32768]; int n; long got = 0; int lastPct = -1;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n); got += n;
                    int pct = total > 0 ? (int) (got * 100 / total) : -1;
                    if (pct != lastPct) { lastPct = pct; sink.send("{\"state\":\"downloading\",\"pct\":" + pct + ",\"got\":" + got + "}"); }
                }
                os.close(); in.close();
                if (total > 0 && got < total) throw new Exception("The download was cut short. Try again.");
                out.setReadable(true, false);
                sink.send("{\"state\":\"installing\"}");
                act.runOnUiThread(new Runnable() { public void run() {
                    try {
                        Uri uri = Uri.parse("content://" + act.getPackageName() + ".apk/update.apk");
                        Intent i = new Intent(Intent.ACTION_VIEW);
                        i.setDataAndType(uri, "application/vnd.android.package-archive");
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        act.startActivity(i);
                    } catch (Exception e) {
                        sink.send("{\"state\":\"error\",\"message\":" + q("Couldn't open the installer: " + e.getMessage()) + "}");
                    }
                }});
            } catch (Exception e) {
                sink.send("{\"state\":\"error\",\"message\":" + q(friendly(e)) + "}");
            } finally { busy = false; }
        }}).start();
    }

    private static String friendly(Exception e) {
        String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        if (e instanceof java.net.UnknownHostException) return "No internet connection. Check your Fire TV's network.";
        if (e instanceof java.net.SocketTimeoutException) return "GitHub took too long to answer. Try again.";
        return m;
    }
}
