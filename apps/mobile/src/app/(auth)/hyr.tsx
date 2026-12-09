import { Link } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorText, Input, styles } from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onLogin() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(errorMessage(error));
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: "center" }}>
          <Text style={{ fontSize: 36, fontWeight: "800", color: colors.primary }}>Pharma24</Text>
          <Text style={[styles.muted, { marginTop: 6, marginBottom: 32, fontSize: 16 }]}>
            Farmacia në derën tënde, në Tiranë.
          </Text>
          <Input
            label="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <Input label="Fjalëkalimi" secureTextEntry value={password} onChangeText={setPassword} />
          <ErrorText>{error}</ErrorText>
          <Button title="Hyr" onPress={onLogin} loading={busy} disabled={!email || !password} />
          <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 20 }}>
            <Text style={styles.muted}>Nuk keni llogari? </Text>
            <Link href="/regjistrohu" style={{ color: colors.primary, fontWeight: "600" }}>
              Regjistrohuni
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
