import { Tabs } from "expo-router/js-tabs";
import { Text } from "react-native";
import { colors } from "@/lib/theme";

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function CourierTabs() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.primary, headerTitleStyle: { fontWeight: "700" } }}>
      <Tabs.Screen name="index" options={{ title: "Porosi të lira", tabBarIcon: icon("📋") }} />
      <Tabs.Screen name="aktive" options={{ title: "Dërgesa aktive", tabBarIcon: icon("🛵") }} />
      <Tabs.Screen name="profili" options={{ title: "Profili", tabBarIcon: icon("👤") }} />
    </Tabs>
  );
}
