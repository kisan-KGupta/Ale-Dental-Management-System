import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { Colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth-context";

export default function IndexRedirect() {
  const { ready, mode } = useAuth();

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: Colors.surface,
        }}
      >
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (mode === "staff") {
    return <Redirect href="/(staff)" />;
  }
  if (mode === "patient" || mode === "guest") {
    return <Redirect href="/(patient)" />;
  }
  return <Redirect href="/sign-in" />;
}
