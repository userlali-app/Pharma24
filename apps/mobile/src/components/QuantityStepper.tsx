import { Pressable, Text, View } from "react-native";
import { colors } from "@/lib/theme";

export function QuantityStepper({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const btn = {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable style={btn} onPress={() => onChange(value - 1)} accessibilityLabel="Zbrit">
        <Text style={{ fontSize: 18, color: colors.primaryDark, fontWeight: "700" }}>−</Text>
      </Pressable>
      <Text style={{ minWidth: 20, textAlign: "center", fontWeight: "600" }}>{value}</Text>
      <Pressable
        style={[btn, value >= max && { opacity: 0.4 }]}
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
        accessibilityLabel="Shto"
      >
        <Text style={{ fontSize: 18, color: colors.primaryDark, fontWeight: "700" }}>+</Text>
      </Pressable>
    </View>
  );
}
