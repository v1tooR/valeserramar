import { StyleSheet, Platform } from "react-native";
export const colors = {
  dark: "#06382F",
  green: "#075448",
  lime: "#8BE31E",
  grass: "#1F8A1F",
  water: "#00B4FF",
  sun: "#FFC107",
  peach: "#F7EBDD",
  white: "#FFFFFF",
  muted: "#475F59",
  border: "#D6E3DF",
  soft: "#F4F8F6",
  mint: "#DEF3E7",
  yellow: "#FFF3CD",
  amber: "#654D04",
  blue: "#DCF5FF",
  red: "#503D03",
};
const display =
  Platform.OS === "web"
    ? { fontWeight: "700" as const }
    : { fontFamily: "Montserrat-Bold", fontWeight: "normal" as const };
export const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  grow: { flex: 1 },
  title: {
    fontSize: 26,
    letterSpacing: -0.6,
    ...display,
    color: colors.dark,
    lineHeight: 32,
  },
  heading: {
    fontSize: 19,
    letterSpacing: -0.35,
    ...display,
    color: colors.dark,
    lineHeight: 26,
  },
  body: { fontSize: 15, color: colors.dark, lineHeight: 21 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  label: {
    fontSize: 13,
    color: colors.dark,
    fontWeight: "600",
    marginBottom: 5,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.green,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  card: {
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.white,
    gap: 8,
  },
  field: {
    minHeight: 52,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.dark,
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  thumb: {
    width: 88,
    height: 98,
    borderRadius: 14,
    backgroundColor: colors.soft,
  },
});
