import { Tabs } from "expo-router/js-tabs";
import { Text } from "react-native";
import { useCart } from "@/lib/cart";
import { colors } from "@/lib/theme";

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function CustomerTabs() {
  const { count } = useCart();
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.primary, headerTitleStyle: { fontWeight: "700" } }}>
      <Tabs.Screen name="index" options={{ title: "Farmacitë", tabBarIcon: icon("🏥") }} />
      <Tabs.Screen
        name="shporta"
        options={{ title: "Shporta", tabBarIcon: icon("🛒"), tabBarBadge: count > 0 ? count : undefined }}
      />
      <Tabs.Screen name="porosite" options={{ title: "Porositë", tabBarIcon: icon("📦") }} />
      <Tabs.Screen name="profili" options={{ title: "Profili", tabBarIcon: icon("👤") }} />
    </Tabs>
  );
}
