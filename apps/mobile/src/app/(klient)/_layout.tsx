import { Stack } from "expo-router";
import { colors } from "@/lib/theme";

export default function CustomerLayout() {
  return (
    <Stack screenOptions={{ headerTintColor: colors.primaryDark, headerBackTitle: "Mbrapa" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="farmacia/[id]" options={{ title: "Farmacia" }} />
      <Stack.Screen name="porosia/[id]" options={{ title: "Porosia" }} />
    </Stack>
  );
}
