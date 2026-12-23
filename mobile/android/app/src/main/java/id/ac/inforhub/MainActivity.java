package id.ac.inforhub;

import android.os.Bundle;
import android.webkit.CookieManager;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Aplikasi berjalan di https://localhost sedangkan API di inforhub.vercel.app,
        // sehingga cookie sesi dianggap cookie pihak ketiga. WebView menolaknya secara bawaan.
        CookieManager.getInstance().setAcceptThirdPartyCookies(getBridge().getWebView(), true);
    }
}
