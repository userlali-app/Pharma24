import { Text, View } from "react-native";
import { styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { ProfileForm } from "../(klient)/(tabs)/profili";

export default function CourierProfileScreen() {
  const { profile } = useAuth();
  return (
    <View style={styles.screen}>
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <Text style={{ color: profile?.is_approved ? colors.primaryDark : "#b45309", fontWeight: "600" }}>
          {profile?.is_approved ? "✅ Llogari aktive" : "⏳ Në pritje të aprovimit nga administratori"}
        </Text>
      </View>
      <ProfileForm />
    </View>
  );
}
