package com.voicecheck.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import java.util.Locale;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private static final int REQ_RECORD_AUDIO = 1001;
    private static final int REQ_GOOGLE_SIGN_IN = 1002;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private GoogleSignInClient googleSignInClient;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        tts = new TextToSpeech(this, this);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
            webView.addJavascriptInterface(new AndroidTTSBridge(), "AndroidTTS");
            webView.addJavascriptInterface(new AndroidGoogleAuthBridge(), "AndroidGoogleAuth");
        }

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                    this,
                    new String[]{
                            Manifest.permission.RECORD_AUDIO,
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                    },
                    REQ_RECORD_AUDIO
            );
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_GOOGLE_SIGN_IN) {
            Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
            try {
                GoogleSignInAccount account = task.getResult(ApiException.class);
                JSONObject json = new JSONObject();
                json.put("googleId", account.getId() != null ? account.getId() : "");
                json.put("name", account.getDisplayName() != null ? account.getDisplayName() : "Driver");
                json.put("email", account.getEmail() != null ? account.getEmail() : "");
                json.put("picture", account.getPhotoUrl() != null ? account.getPhotoUrl().toString() : "");
                notifyJsGoogleAuthSuccess(json.toString());
            } catch (Exception e) {
                notifyJsGoogleAuthError("Google sign-in failed (code " + e.getMessage() + ")");
            }
        }
    }

    private void notifyJsGoogleAuthSuccess(final String jsonPayload) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        runOnUiThread(() ->
                webView.evaluateJavascript(
                        "if (window.__onNativeGoogleAuthSuccess) { window.__onNativeGoogleAuthSuccess(" + jsonPayload + "); }",
                        null
                )
        );
    }

    private void notifyJsGoogleAuthError(final String message) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        final String safeMsg = JSONObject.quote(message == null ? "Sign-in failed" : message);
        runOnUiThread(() ->
                webView.evaluateJavascript(
                        "if (window.__onNativeGoogleAuthError) { window.__onNativeGoogleAuthError(" + safeMsg + "); }",
                        null
                )
        );
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            int result = tts.setLanguage(Locale.US);
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.getDefault());
            }
            tts.setSpeechRate(0.9f);
            tts.setPitch(1.0f);
            tts.setAudioAttributes(
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
            );
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {}

                @Override
                public void onDone(String utteranceId) {
                    notifyJsTtsDone(utteranceId);
                }

                @Override
                public void onError(String utteranceId) {
                    notifyJsTtsDone(utteranceId);
                }
            });
            ttsReady = true;
        }
    }

    private void notifyJsTtsDone(final String utteranceId) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        final String safeId = utteranceId == null ? "" : utteranceId.replace("'", "");
        runOnUiThread(() ->
                webView.evaluateJavascript(
                        "if (window.__onNativeTtsDone) { window.__onNativeTtsDone('" + safeId + "'); }",
                        null
                )
        );
    }

    @Override
    public void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        super.onDestroy();
    }

    public class AndroidTTSBridge {
        @JavascriptInterface
        public void speak(String text, String utteranceId) {
            if (tts != null && ttsReady && text != null && !text.isEmpty()) {
                Bundle params = new Bundle();
                params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, utteranceId);
                // 320ms silent pre-roll wakes up phone/Bluetooth audio route so first words are never clipped
                tts.playSilentUtterance(320, TextToSpeech.QUEUE_FLUSH, "preroll_" + utteranceId);
                tts.speak(text, TextToSpeech.QUEUE_ADD, params, utteranceId);
            } else {
                notifyJsTtsDone(utteranceId);
            }
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null) {
                tts.stop();
            }
        }
    }

    public class AndroidGoogleAuthBridge {
        @JavascriptInterface
        public void signIn(String webClientId) {
            runOnUiThread(() -> {
                GoogleSignInOptions.Builder builder =
                        new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                                .requestEmail()
                                .requestProfile();
                if (webClientId != null && !webClientId.isEmpty()) {
                    builder.requestIdToken(webClientId);
                }
                googleSignInClient = GoogleSignIn.getClient(MainActivity.this, builder.build());
                googleSignInClient.signOut().addOnCompleteListener(task ->
                        startActivityForResult(googleSignInClient.getSignInIntent(), REQ_GOOGLE_SIGN_IN)
                );
            });
        }

        @JavascriptInterface
        public void signOut() {
            if (googleSignInClient != null) {
                runOnUiThread(() -> googleSignInClient.signOut());
            }
        }
    }
}
