package com.swinauto.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.provider.Settings;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.database.Cursor;
import android.provider.OpenableColumns;
import org.json.JSONArray;
import java.io.FileInputStream;
import java.util.HashMap;
import java.util.Map;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Обёртка: показывает веб-версию $winAuto II из assets на весь экран. */
public class MainActivity extends Activity {
    private static final String RELEASES_PAGE = "https://github.com/MotyaSolik/swin-auto-2/releases/latest";
    private static final String RELEASES_DOWNLOAD = "https://github.com/MotyaSolik/swin-auto-2/releases/download/";
    private WebView web;
    private boolean pendingInstall = false;
    private volatile boolean downloading = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(17, 16, 24));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);              // localStorage для сохранений
        s.setAllowFileAccess(true);                // загрузка из file:///android_asset
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            // «Моя музыка»: файлы из папки приложения отдаём по адресу https://mymusic.local/<имя>
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!"mymusic.local".equals(u.getHost())) return null;
                try {
                    String name = new File(u.getPath() == null ? "" : u.getPath()).getName();
                    File f = new File(musicDir(), name);
                    if (!f.isFile()) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), null);
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "*");
                    h.put("Content-Length", String.valueOf(f.length()));
                    return new WebResourceResponse(mimeOf(name), null, 200, "OK", h, new FileInputStream(f));
                } catch (Exception e) {
                    return null;
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("file".equals(u.getScheme())) return false;
                openExternal(u.toString());   // внешние ссылки — в браузер
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient());
        setContentView(web);

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/index.html");
        hideSystemBars();
    }

    private void openExternal(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) { /* нет браузера */ }
    }

    /** Мост для игры: версия приложения и открытие ссылок в браузере. */
    private class Bridge {
        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "?";
            }
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public int versionCode() {
            try {
                android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? (int) pi.getLongVersionCode() : pi.versionCode;
            } catch (Exception e) {
                return 0;
            }
        }

        @JavascriptInterface
        public void checkUpdate() {
            new Thread(MainActivity.this::doCheckUpdate).start();
        }

        @JavascriptInterface
        public void downloadUpdate(String url) {
            if (downloading || url == null || !url.startsWith("https://")) return;
            downloading = true;
            new Thread(() -> doDownload(url)).start();
        }

        @JavascriptInterface
        public void showKeyboard() {
            runOnUiThread(() -> {
                web.requestFocus();
                android.view.inputmethod.InputMethodManager imm =
                        (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(web, android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);
            });
        }

        @JavascriptInterface
        public void hideKeyboard() {
            runOnUiThread(() -> {
                android.view.inputmethod.InputMethodManager imm =
                        (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (imm != null) imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
                hideSystemBars();
            });
        }

        // ---------- «Моя музыка» ----------
        @JavascriptInterface
        public void pickMusic() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("audio/*");
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(i, REQ_MUSIC);
                } catch (Exception e) {
                    js("window.onMyMusic && window.onMyMusic(null, " + q("Не открыть выбор файлов: " + e.getMessage()) + ")");
                }
            });
        }

        @JavascriptInterface
        public String listMusic() { return musicList(); }

        @JavascriptInterface
        public void removeMusic(String name) {
            File f = new File(musicDir(), new File(name == null ? "" : name).getName());
            if (f.isFile()) f.delete();
        }

        @JavascriptInterface
        public void openUrl(String url) {
            if (url == null || !url.startsWith("https://")) return;
            runOnUiThread(() -> openExternal(url));
        }
    }

    private static final int REQ_MUSIC = 7;

    private File musicDir() {
        File d = new File(getFilesDir(), "music");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static String mimeOf(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".ogg") || n.endsWith(".oga")) return "audio/ogg";
        if (n.endsWith(".wav")) return "audio/wav";
        if (n.endsWith(".m4a") || n.endsWith(".aac")) return "audio/mp4";
        if (n.endsWith(".flac")) return "audio/flac";
        return "audio/mpeg";
    }

    private String musicList() {
        JSONArray a = new JSONArray();
        File[] fs = musicDir().listFiles();
        if (fs != null) {
            java.util.Arrays.sort(fs, (x, y) -> Long.compare(x.lastModified(), y.lastModified()));
            for (File f : fs) if (f.isFile()) a.put(f.getName());
        }
        return a.toString();
    }

    private String displayName(Uri uri) {
        String name = null;
        try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) name = c.getString(i);
            }
        } catch (Exception ignored) { /* без имени */ }
        if (name == null) name = "track_" + System.currentTimeMillis() + ".mp3";
        return name.replaceAll("[\\/:*?\"<>|]", "_");
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_MUSIC) return;
        if (resultCode != RESULT_OK || data == null) { js("window.onMyMusic && window.onMyMusic(" + musicList() + ", null)"); return; }
        final java.util.List<Uri> uris = new java.util.ArrayList<>();
        if (data.getClipData() != null) for (int i = 0; i < data.getClipData().getItemCount(); i++) uris.add(data.getClipData().getItemAt(i).getUri());
        else if (data.getData() != null) uris.add(data.getData());
        new Thread(() -> {
            int ok = 0;
            for (Uri u : uris) {
                try (InputStream in = getContentResolver().openInputStream(u);
                     OutputStream out = new FileOutputStream(new File(musicDir(), displayName(u)))) {
                    if (in == null) continue;
                    byte[] buf = new byte[65536]; int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    ok++;
                } catch (Exception ignored) { /* пропускаем файл */ }
            }
            js("window.onMyMusic && window.onMyMusic(" + musicList() + ", " + q(ok + "") + ")");
        }).start();
    }

    // ---------- Обновление из игры ----------
    private void js(String code) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    private static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    // Номер последней версии берём из перенаправления github.com/.../releases/latest → .../tag/apk-N.
    // Это обычная страница, а не GitHub API: у API лимит 60 запросов в час на IP,
    // и на мобильном интернете (один IP на тысячи людей) он часто исчерпан → ошибка 403.
    private void doCheckUpdate() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(RELEASES_PAGE).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(10000);
            c.setReadTimeout(15000);
            c.setRequestMethod("HEAD");
            c.setRequestProperty("User-Agent", "SwinAuto2-Android");
            int code = c.getResponseCode();
            String loc = c.getHeaderField("Location");
            if (code < 300 || code >= 400 || loc == null) throw new Exception("GitHub ответил " + code);
            String tag = loc.substring(loc.lastIndexOf('/') + 1);          // apk-24
            String digits = tag.replaceAll("\\D", "");
            int latest = digits.isEmpty() ? 0 : Integer.parseInt(digits);
            String url = RELEASES_DOWNLOAD + tag + "/SwinAuto2.apk";
            int current = new Bridge().versionCode();
            js("window.onUpdateInfo && window.onUpdateInfo({current:" + current + ",latest:" + latest
                    + ",url:" + q(url) + ",page:" + q(loc) + "})");
        } catch (Exception e) {
            js("window.onUpdateInfo && window.onUpdateInfo({error:" + q(e.getMessage()) + "})");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private void doDownload(String url) {
        HttpURLConnection c = null;
        File out = ApkProvider.updateFile(this);
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "SwinAuto2-Android");
            int code = c.getResponseCode();
            // GitHub отдаёт файл через редирект на другой хост — проходим его вручную при необходимости
            for (int hop = 0; hop < 5 && code >= 300 && code < 400; hop++) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                c = (HttpURLConnection) new URL(new URL(url), loc).openConnection();
                c.setRequestProperty("User-Agent", "SwinAuto2-Android");
                code = c.getResponseCode();
            }
            if (code != 200) throw new Exception("Скачивание: код " + code);
            long total = c.getContentLengthLong();
            try (InputStream in = c.getInputStream(); OutputStream os = new FileOutputStream(out)) {
                byte[] b = new byte[16384];
                long done = 0;
                int n, lastPct = -1;
                while ((n = in.read(b)) > 0) {
                    os.write(b, 0, n);
                    done += n;
                    if (total > 0) {
                        int pct = (int) (done * 100 / total);
                        if (pct != lastPct) { lastPct = pct; js("window.onUpdateProgress && window.onUpdateProgress(" + pct + ")"); }
                    }
                }
            }
            runOnUiThread(this::installApk);
        } catch (Exception e) {
            js("window.onUpdateState && window.onUpdateState('error', " + q(e.getMessage()) + ")");
        } finally {
            downloading = false;
            if (c != null) c.disconnect();
        }
    }

    private void installApk() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
            pendingInstall = true;
            js("window.onUpdateState && window.onUpdateState('permission')");
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            } catch (Exception ignored) { /* нет экрана настроек */ }
            return;
        }
        pendingInstall = false;
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse("content://" + ApkProvider.AUTHORITY + "/" + ApkProvider.FILE_NAME),
                    "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            js("window.onUpdateState && window.onUpdateState('installing')");
        } catch (Exception e) {
            js("window.onUpdateState && window.onUpdateState('error', " + q(e.getMessage()) + ")");
        }
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Кнопка «Назад» ставит игру на паузу (или закрывает карту/диалог). */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.androidBack && window.androidBack()) ? 1 : 0", value -> {
            if (!"1".equals(value)) MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.androidPause && window.androidPause()", null);
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.androidResume && window.androidResume()", null);
        hideSystemBars();
        if (pendingInstall && (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls())) {
            installApk();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
