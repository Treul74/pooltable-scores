// Expo CLI loads .env / .env.local automatically, so dotenv is not needed.

export default {
  expo: {
    name: "Pool Tablescore",
    slug: "pooltable-scores",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "pool-tablescore",
    userInterfaceStyle: "automatic",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.sweatyhands.pooltablescore",
      infoPlist: {
        // Only standard HTTPS is used, so builds skip the export-compliance prompt in TestFlight.
        ITSAppUsesNonExemptEncryption: false
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      softwareKeyboardLayoutMode: "pan",
      package: "com.sweatyhands.pooltablescore",
      // Google Play: only request what the app uses. The avatar picker uses the
      // system photo picker (no media permission needed); camera stays for "Take photo".
      blockedPermissions: [
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.READ_MEDIA_AUDIO",
        "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.RECORD_AUDIO",
        "android.permission.SYSTEM_ALERT_WINDOW"
      ]
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/favicon.png"
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 200,
          "resizeMode": "contain",
          "backgroundColor": "#ffffff"
        }
      ],
      "expo-sqlite",
      "expo-font",
      "expo-image",
      "expo-status-bar",
      "expo-web-browser",
      [
        "expo-image-picker",
        {
          "photosPermission": "Pool Tablescore lets you choose a photo to use as your profile picture.",
          "cameraPermission": "Pool Tablescore lets you take a photo to use as your profile picture.",
          "microphonePermission": false
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      router: {},
      eas: {
        projectId: "4e4b8a20-75fb-4416-84c4-90e28258e42f"
      },
      SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      SUPABASE_ANON_KEY:
        process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    },
    owner: "treul",
    updates: {
      url: "https://u.expo.dev/4e4b8a20-75fb-4416-84c4-90e28258e42f"
    },
    runtimeVersion: {
      policy: "appVersion"
    }
  }
};
