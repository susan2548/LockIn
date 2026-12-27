package th.studypace.app;

import android.app.Application;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.webkit.WebView;

/** API 37's x86_64 16K emulator bundled with WebView 145.0.7632.218
 * crashes natively in WV.rg1.onTrimMemory at TRIM_MEMORY_BACKGROUND.
 * Limit the workaround to that exact test image and WebView version.
 * All physical devices receive the original memory notifications.
 */
public final class LockInApplication extends Application {
    private boolean capEmulatorTrim;

    void webViewStarted(WebView web) {
        if (Build.VERSION.SDK_INT != 37 || !"ranchu".equals(Build.HARDWARE)
                || !"sdk_gphone16k_x86_64".equals(Build.MODEL)) return;
        PackageInfo provider = WebView.getCurrentWebViewPackage();
        capEmulatorTrim = provider != null && "com.google.android.webview".equals(provider.packageName)
                && "145.0.7632.218".equals(provider.versionName);
        // The same virtual GPU can stall in eglClientWaitSyncKHR on the first
        // WebView frame for >5 s. Keep hardware acceleration on physical GPUs.
        if (capEmulatorTrim) web.setLayerType(android.view.View.LAYER_TYPE_SOFTWARE, null);
    }

    @Override public void onTrimMemory(int level) {
        super.onTrimMemory(capEmulatorTrim && level >= TRIM_MEMORY_BACKGROUND
                ? TRIM_MEMORY_UI_HIDDEN : level);
    }
}
