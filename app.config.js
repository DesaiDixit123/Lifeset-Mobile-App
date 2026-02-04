module.exports = {
  expo: {
    name: "LifeSet",
    slug: "lifeset",
    version: "2.0.0",
    orientation: "portrait",
    icon: "./assets/app_icon.png",
    userInterfaceStyle: "light",
    splash: {
      image: "./assets/app_icon.png",
      resizeMode: "contain",
      backgroundColor: "#fafafa"
    },
    assetBundlePatterns: [
      "**/*"
    ],
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.app.lifeset",
      infoPlist: {
        NSContactsUsageDescription: "Allow LifeSet to access your contacts to invite friends."
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/app_icon.png",
        backgroundColor: "#ffffff"
      },
      package: "com.app.lifeset",
      versionCode: 33,
      permissions: [
        "INTERNET",
        "ACCESS_NETWORK_STATE",
        "READ_CONTACTS",
        "WRITE_EXTERNAL_STORAGE",
        "READ_EXTERNAL_STORAGE"
      ]
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    plugins: [
      [
        "expo-notifications",
        {
          icon: "./assets/app_icon.png",
          color: "#ffffff"
        }
      ],
      [
        "expo-contacts",
        {
          contactsPermission: "Allow LifeSet to access your contacts to invite friends."
        }
      ]
      // Note: Firebase plugins are handled via native modules, not Expo plugins
      // They're already installed and configured via Gradle/google-services.json
    ],
    extra: {
      eas: {
        projectId: "b4b97e99-42e0-4d8c-88e1-02fac273b187"
      },
      apiUrl: process.env.EXPO_PUBLIC_API_URL || "http://lifeset-production-alb-1834668951.ap-south-1.elb.amazonaws.com/api/v1"
    },
    owner: "advait_singh"
  }
};





