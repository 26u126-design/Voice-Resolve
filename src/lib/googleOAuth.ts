export interface GoogleOAuthProfile {
  googleId: string;
  name: string;
  email: string;
  picture?: string;
}

interface TokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleOAuth2Client {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    AndroidGoogleAuth?: {
      signIn: (webClientId: string) => void;
      signOut: () => void;
    };
    __onNativeGoogleAuthSuccess?: (profile: GoogleOAuthProfile) => void;
    __onNativeGoogleAuthError?: (message: string) => void;
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => GoogleOAuth2Client;
        };
      };
    };
  }
}

export function getGoogleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';
}

export function isGoogleOAuthConfigured(): boolean {
  const id = getGoogleClientId();
  return id.length > 10 && id.includes('.apps.googleusercontent.com');
}

export function signInWithRealGoogleOAuth(): Promise<GoogleOAuthProfile> {
  return new Promise((resolve, reject) => {
    const clientId = getGoogleClientId();
    if (!clientId) {
      reject(new Error('Missing VITE_GOOGLE_CLIENT_ID'));
      return;
    }

    // Native Android APK path via Google Play Services Account Picker
    if (window.AndroidGoogleAuth) {
      window.__onNativeGoogleAuthSuccess = (profile) => {
        window.__onNativeGoogleAuthSuccess = undefined;
        window.__onNativeGoogleAuthError = undefined;
        resolve(profile);
      };
      window.__onNativeGoogleAuthError = (msg) => {
        window.__onNativeGoogleAuthSuccess = undefined;
        window.__onNativeGoogleAuthError = undefined;
        reject(new Error(msg || 'Google sign-in cancelled.'));
      };
      window.AndroidGoogleAuth.signIn(clientId);
      return;
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(
        new Error(
          'Google Identity Services script is still loading or blocked offline.'
        )
      );
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async (tokenResponse) => {
        if (tokenResponse.error || !tokenResponse.access_token) {
          reject(
            new Error(
              tokenResponse.error_description ||
                tokenResponse.error ||
                'Google sign-in was cancelled.'
            )
          );
          return;
        }

        try {
          const res = await fetch(
            'https://www.googleapis.com/oauth2/v3/userinfo',
            {
              headers: {
                Authorization: `Bearer ${tokenResponse.access_token}`,
              },
            }
          );
          if (!res.ok) {
            throw new Error('Failed to fetch Google user profile');
          }
          const data = (await res.json()) as {
            sub: string;
            name?: string;
            email?: string;
            picture?: string;
          };
          if (!data.email) {
            throw new Error('Google account email not returned');
          }
          resolve({
            googleId: data.sub,
            name: data.name || data.email.split('@')[0],
            email: data.email,
            picture: data.picture,
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Google profile error'));
        }
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'Google popup closed'));
      },
    });

    client.requestAccessToken({ prompt: 'select_account' });
  });
}
