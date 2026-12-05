package app.tastechef.mobile;

import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.Toast;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private static boolean rendererRestarted = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (rendererRestarted) {
            rendererRestarted = false;
            Toast.makeText(
                this,
                "The on-device model stopped. Your recipe library is ready.",
                Toast.LENGTH_LONG
            ).show();
        }

        Bridge bridge = getBridge();
        if (bridge == null) {
            return;
        }

        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                    // Huawei's 32-bit WebView can abort its renderer while ONNX
                    // Runtime loads the model. Returning true keeps the app
                    // process alive; recreating the activity gives the WebView
                    // a clean renderer while localStorage keeps the menu and
                    // account state.
                    rendererRestarted = true;
                    runOnUiThread(() -> recreate());
                    return true;
                }
            }
        );
    }
}
