import type { ExpoConfig } from "expo/config";

// Çelësat lexohen nga .env (shih .env.example dhe README).
const GOOGLE_MAPS_ANDROID = process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? "";
const GOOGLE_MAPS_IOS = process.env.GOOGLE_MAPS_IOS_API_KEY ?? "";
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: "Pharma24",
  slug: "pharma24",
  scheme: "pharma24",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  ios: {
    supportsTablet: false,
    bundleIdentifier: "al.pharma24.app",
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        "Pharma24 përdor vendndodhjen tuaj për adresën e dorëzimit dhe për gjurmimin e dërgesës.",
    },
  },
  android: {
    package: "al.pharma24.app",
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
    // Skedari nga Firebase Console (FCM) – shih README. Mos e ruani në git.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? undefined,
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Pharma24 përdor vendndodhjen tuaj për adresën e dorëzimit dhe për gjurmimin e dërgesës.",
      },
    ],
    "expo-notifications",
    [
      "react-native-maps",
      {
        androidGoogleMapsApiKey: GOOGLE_MAPS_ANDROID,
        iosGoogleMapsApiKey: GOOGLE_MAPS_IOS,
      },
    ],
  ],
  extra: EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {},
};

export default config;
