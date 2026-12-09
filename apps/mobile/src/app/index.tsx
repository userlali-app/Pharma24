import { Redirect } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Loading, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function Index() {
  const { session, profile, signOut } = useAuth();

  if (!isSupabaseConfigured) {
    return (
      <SafeAreaView style={[styles.screen, styles.center, { padding: 24 }]}>
        <Text style={styles.h1}>Pharma24</Text>
        <Text style={[styles.muted, { textAlign: "center", marginTop: 12 }]}>
          Supabase nuk është konfiguruar. Kopjoni .env.example si .env dhe plotësoni EXPO_PUBLIC_SUPABASE_URL dhe
          EXPO_PUBLIC_SUPABASE_ANON_KEY (shih README).
        </Text>
      </SafeAreaView>
    );
  }

  if (!session) return <Redirect href="/hyr" />;
  if (!profile) return <Loading />;
  if (profile.role === "customer") return <Redirect href="/(klient)/(tabs)" />;
  if (profile.role === "courier") return <Redirect href="/(korrier)" />;

  return (
    <SafeAreaView style={[styles.screen, styles.center, { padding: 24 }]}>
      <Text style={styles.h1}>Pharma24</Text>
      <Text style={[styles.muted, { textAlign: "center", marginVertical: 16 }]}>
        Llogaritë e farmacive dhe të administratorit përdorin panelin web të Pharma24.
      </Text>
      <View style={{ width: "100%" }}>
        <Button title="Dil" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}
