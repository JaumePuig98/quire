package io.github.jaumepuig98.quire;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.graphics.Color;
import android.util.Base64;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Files (Android's own picker, so Drive, OneDrive and Dropbox work in place), "Open with" and app updates. */
@CapacitorPlugin(name = "QuireFiles")
public class QuireFilesPlugin extends Plugin {
    private static final long MAX_READ = 60L * 1024 * 1024;
    private Intent pendingLaunch;
    private Intent coldIntent; // Capacitor hands the start-up intent to handleOnNewIntent too: it must not open the file twice

    @Override
    public void load() {
        Intent i = getActivity().getIntent();
        if (isOpenIntent(i)) { pendingLaunch = i; coldIntent = i; }
        // an update that was installed leaves its download behind
        File f = new File(getContext().getCacheDir(), "updates/Quire-update.apk");
        if (f.exists()) //noinspection ResultOfMethodCallIgnored
            f.delete();
    }

    private boolean isOpenIntent(Intent i) {
        return i != null && (Intent.ACTION_VIEW.equals(i.getAction()) || Intent.ACTION_EDIT.equals(i.getAction())) && i.getData() != null;
    }

    private JSObject describe(Intent i) {
        Uri u = i.getData();
        try {
            if ((i.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION) != 0)
                getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception ignored) { /* a temporary grant is all we get */ }
        JSObject o = new JSObject();
        o.put("uri", u.toString());
        o.put("name", displayName(u));
        return o;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == coldIntent) { coldIntent = null; return; }
        if (isOpenIntent(intent)) notifyListeners("openFile", describe(intent), true);
    }

    @PluginMethod
    public void launchFile(PluginCall call) {
        JSObject o = new JSObject();
        if (pendingLaunch != null) {
            o = describe(pendingLaunch);
            pendingLaunch = null;
        }
        call.resolve(o);
    }

    private String displayName(Uri u) {
        try (Cursor c = getContext().getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null && !n.isEmpty()) return n;
            }
        } catch (Exception ignored) { /* fall back to the path */ }
        String p = u.getLastPathSegment();
        if (p == null) return "Untitled";
        int s = Math.max(p.lastIndexOf('/'), p.lastIndexOf(':'));
        return s >= 0 ? p.substring(s + 1) : p;
    }

    /* ---------- picker ---------- */
    @PluginMethod
    public void pick(PluginCall call) {
        String mode = call.getString("mode", "open");
        Intent i;
        if ("save".equals(mode)) {
            i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(call.getString("mime", "application/octet-stream"));
            i.putExtra(Intent.EXTRA_TITLE, call.getString("name", "Untitled.draft"));
        } else {
            i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*"); // .md and .draft are often not recognised, so every file is offered
        }
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.resolve(new JSObject()); // cancelled
            return;
        }
        Uri u = result.getData().getData();
        try {
            getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception e) {
            try { getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception ignored) { /* temporary only */ }
        }
        JSObject o = new JSObject();
        o.put("uri", u.toString());
        o.put("name", displayName(u));
        call.resolve(o);
    }

    /* ---------- read, write, stat ---------- */
    private long[] statOf(Uri u) {
        long m = 0, s = 0;
        try (Cursor c = getContext().getContentResolver().query(u, new String[]{DocumentsContract.Document.COLUMN_LAST_MODIFIED, OpenableColumns.SIZE}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                if (!c.isNull(0)) m = c.getLong(0);
                if (!c.isNull(1)) s = c.getLong(1);
            }
        } catch (Exception ignored) { /* some providers do not say */ }
        return new long[]{m, s};
    }

    @PluginMethod
    public void stat(PluginCall call) {
        new Thread(() -> {
            try {
                Uri u = Uri.parse(call.getString("uri", ""));
                long[] st = statOf(u);
                JSObject o = new JSObject();
                o.put("exists", st[0] != 0 || st[1] != 0 || canOpen(u));
                o.put("mtime", st[0]);
                o.put("size", st[1]);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    private boolean canOpen(Uri u) {
        try (InputStream in = getContext().getContentResolver().openInputStream(u)) { return in != null; } catch (Exception e) { return false; }
    }

    @PluginMethod
    public void read(PluginCall call) {
        new Thread(() -> {
            try {
                Uri u = Uri.parse(call.getString("uri", ""));
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = getContext().getContentResolver().openInputStream(u)) {
                    if (in == null) throw new Exception("The file is not available.");
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        if (out.size() > MAX_READ) throw new Exception("The file is too large to open.");
                    }
                }
                long[] st = statOf(u);
                JSObject o = new JSObject();
                o.put("text", new String(out.toByteArray(), StandardCharsets.UTF_8));
                o.put("size", out.size());
                o.put("mtime", st[0]);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void write(PluginCall call) {
        new Thread(() -> {
            try {
                Uri u = Uri.parse(call.getString("uri", ""));
                byte[] data;
                String b64 = call.getString("base64");
                if (b64 != null) data = Base64.decode(b64, Base64.DEFAULT);
                else data = call.getString("text", "").getBytes(StandardCharsets.UTF_8);
                ContentResolver cr = getContext().getContentResolver();
                OutputStream os;
                try {
                    os = cr.openOutputStream(u, "wt"); // replaces the old contents
                } catch (Exception first) {
                    os = cr.openOutputStream(u, "w");
                }
                if (os == null) throw new Exception("This file cannot be written to. Use Save as to keep a copy.");
                try (OutputStream o2 = os) { o2.write(data); o2.flush(); }
                long[] st = statOf(u);
                JSObject o = new JSObject();
                o.put("mtime", st[0]);
                o.put("size", st[1] != 0 ? st[1] : data.length);
                call.resolve(o);
            } catch (SecurityException e) {
                call.reject("Quire has no permission to change this file. Use Save as to keep a copy.");
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    /* ---------- the bars at the top and bottom of the screen follow the page colour ---------- */
    @PluginMethod
    public void setBars(PluginCall call) {
        final String color = call.getString("color", "#f4f0e8");
        final boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            try {
                Window w = getActivity().getWindow();
                int c = Color.parseColor(color);
                w.setStatusBarColor(c);
                w.setNavigationBarColor(c);
                WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, w.getDecorView());
                ic.setAppearanceLightStatusBars(!dark);
                ic.setAppearanceLightNavigationBars(!dark);
            } catch (Exception ignored) { /* the default bars stay */ }
        });
        call.resolve();
    }

    /* ---------- app and updates ---------- */
    @PluginMethod
    public void appInfo(PluginCall call) {
        JSObject o = new JSObject();
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            o.put("version", p.versionName);
        } catch (Exception e) {
            o.put("version", "");
        }
        call.resolve(o);
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** True when Android lets Quire install updates (the "install unknown apps" switch for Quire is on). */
    @PluginMethod
    public void canInstallUpdates(PluginCall call) {
        JSObject o = new JSObject();
        o.put("allowed", canInstall());
        call.resolve(o);
    }

    @PluginMethod
    public void downloadUpdate(PluginCall call) {
        final String url = call.getString("url", "");
        final long size = call.getLong("size", 0L);
        final String sha = call.getString("sha256", "");
        if (!url.startsWith("https://")) { call.reject("The update address is not secure."); return; }
        if (!canInstall()) {
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(s);
            JSObject o = new JSObject();
            o.put("needsPermission", true);
            call.resolve(o);
            return;
        }
        new Thread(() -> {
            File dir = new File(getContext().getCacheDir(), "updates");
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
            File f = new File(dir, "Quire-update.apk");
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                c.setInstanceFollowRedirects(true);
                if (c.getResponseCode() != 200) throw new Exception("The download failed (" + c.getResponseCode() + ").");
                long total = c.getContentLengthLong() > 0 ? c.getContentLengthLong() : size;
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                long got = 0;
                int lastPct = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(f)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        md.update(buf, 0, n);
                        got += n;
                        int pct = total > 0 ? (int) (got * 100 / total) : 0;
                        if (pct != lastPct) {
                            lastPct = pct;
                            JSObject p = new JSObject();
                            p.put("percent", pct);
                            notifyListeners("updateProgress", p);
                        }
                    }
                }
                if (size > 0 && f.length() != size) throw new Exception("The download is incomplete. Try again.");
                if (!sha.isEmpty()) {
                    StringBuilder hex = new StringBuilder();
                    for (byte b : md.digest()) hex.append(String.format("%02x", b));
                    if (!hex.toString().equalsIgnoreCase(sha)) throw new Exception("The download did not match its checksum, so it was not installed.");
                }
                JSObject o = new JSObject();
                o.put("ok", true);
                call.resolve(o);
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        try {
            File f = new File(getContext().getCacheDir(), "updates/Quire-update.apk");
            if (!f.exists()) throw new Exception("The update file is missing. Download it again.");
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }
}
