import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Regjistron pajisjen për njoftime push dhe ruan token-in në profil.
 * Në Android, Expo Push përdor FCM (kërkon google-services.json + çelësin
 * FCM të ngarkuar në EAS). Shih README.
 */
export async function registerForPush(userId: string): Promise<void> {
  try {
    if (!Device.isDevice) return;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("orders", {
        name: "Porositë",
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (existing !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== "granted") return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn("Pharma24: EAS_PROJECT_ID mungon – njoftimet push janë të çaktivizuara.");
      return;
    }
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await supabase.from("profiles").update({ push_token: token }).eq("id", userId);
  } catch (e) {
    console.warn("Pharma24: regjistrimi për push dështoi", e);
  }
}
