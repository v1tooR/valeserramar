import { Skeleton } from "../features/feedback/Skeleton";
import { connectionMessage } from "../features/feedback/status";
import { Alert } from "./Dialogs";
import { errorMessage } from "../api/client";
import { Tap as Pressable } from "./Motion";
import { CommonActions } from "@react-navigation/native";
import React, { useContext, useEffect, useState, useRef } from "react";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { Entrance } from "./Motion";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, FontAwesome } from "@expo/vector-icons";
import { colors as c, styles as s } from "../theme";
import { BrandMark } from "./BrandMark";
import {
  headerMarkRadius,
  headerMarkSize,
  SplashHandoffContext,
} from "../splash/handoff";
import { useNav, type ScreenName } from "../navigation";
import { useStore } from "../store";
export type IconName = React.ComponentProps<typeof Feather>["name"];
export function Icon({
  name,
  size = 21,
  color = c.green,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <Feather name={name} size={size} color={color} />;
}
export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={u.iconButton}
    >
      <Icon name={icon} />
    </Pressable>
  );
}
export function Button({
  title,
  onPress,
  secondary,
  inline,
  advertiserAction,
  danger,
  disabled,
  icon,
  loading,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  inline?: boolean;
  advertiserAction?: boolean;
  danger?: boolean;
  disabled?: boolean;
  icon?: IconName;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        inline ? { justifyContent: "center", minHeight: 44 } : u.button,
        secondary && !inline && u.secondary,
        advertiserAction && { backgroundColor: c.sun },
        danger && { backgroundColor: c.red },
        { opacity: disabled || loading ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.white} />
      ) : (
        <>
          {icon && (
            <Icon
              name={icon}
              size={18}
              color={advertiserAction ? c.dark : secondary ? c.green : c.white}
            />
          )}
          <Text
            style={{
              color: advertiserAction ? c.dark : secondary ? c.green : c.white,
              fontSize: 15,
              fontWeight: "700",
              textAlign: "center",
              flexShrink: 1,
            }}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
export function Chip({
  title,
  selected,
  onPress,
}: {
  title: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        u.chip,
        selected && { backgroundColor: c.green, borderColor: c.green },
      ]}
    >
      <Text
        style={{
          color: selected ? c.white : c.muted,
          fontSize: 13,
          fontWeight: selected ? "600" : "400",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  error,
  action,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  action?: { icon: IconName; label: string; onPress: () => void };
}) {
  const input = (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor="#475F59"
      {...props}
      style={[
        s.field,
        props.multiline && { minHeight: 92, textAlignVertical: "top" },
        props.style,
        action && u.fieldWithAction,
      ]}
    />
  );
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.label}>{label}</Text>
      {action ? (
        <View>
          {input}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={action.onPress}
            style={u.fieldAction}
          >
            <Icon name={action.icon} size={20} />
          </Pressable>
        </View>
      ) : (
        input
      )}
      {error && <Text style={{ color: c.red }}>{error}</Text>}
    </View>
  );
}
export function Notice({
  children,
  tone = "green",
}: {
  children: React.ReactNode;
  tone?: "green" | "amber" | "blue" | "red";
}) {
  return (
    <View
      style={{
        borderRadius: 14,
        padding: 14,
        backgroundColor:
          tone === "amber"
            ? c.yellow
            : tone === "blue"
              ? c.blue
              : tone === "red"
                ? "#FFF3CD"
                : c.mint,
      }}
    >
      <Text
        style={[
          s.body,
          { fontSize: 13, color: tone === "red" ? c.red : c.dark },
        ]}
      >
        {children}
      </Text>
    </View>
  );
}
export function Badge({ text }: { text: string }) {
  const pending = /análise|Pendente|Correções|Rascunho/.test(text);
  const bad = /Recus|Cancel|Desativ/.test(text);
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: bad ? "#FFF3CD" : pending ? c.yellow : c.mint,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 20,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          color: bad ? c.red : pending ? c.amber : c.green,
          fontWeight: "600",
        }}
      >
        ● {text}
      </Text>
    </View>
  );
}
export function Section({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={s.between}>
      <Text accessibilityRole="header" style={[s.heading, { flexShrink: 1 }]}>
        {title}
      </Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={{ justifyContent: "center" }}
        >
          <Text style={{ color: c.green, fontSize: 12, fontWeight: "600" }}>
            {action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
export function Row({
  continuous,
  title,
  subtitle,
  icon = "chevron-right",
  onPress,
}: {
  title: string;
  subtitle?: string;
  continuous?: boolean;
  icon?: IconName;
  onPress: () => void;
}) {
  if (continuous)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={subtitle ? title + ", " + subtitle : title}
        onPress={onPress}
        style={[s.row, { gap: 16, paddingHorizontal: 16 }]}
      >
        <Icon name={icon} size={22} />
        <View
          style={[
            s.row,
            s.grow,
            {
              minHeight: subtitle ? 68 : 56,
              borderBottomWidth: 1,
              borderColor: c.border,
              paddingVertical: 8,
            },
          ]}
        >
          <View style={s.grow}>
            <Text style={[s.body, { fontWeight: "600" }]}>{title}</Text>
            {!!subtitle && <Text style={s.muted}>{subtitle}</Text>}
          </View>
          <Icon name="chevron-right" size={18} color={c.muted} />
        </View>
      </Pressable>
    );
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      style={[s.card, s.row, { padding: 12, gap: 12 }]}
    >
      <View style={u.smallIcon}>
        <Icon name={icon} size={18} />
      </View>
      <View style={s.grow}>
        <Text style={[s.body, { fontWeight: "600" }]}>{title}</Text>
        {subtitle && <Text style={s.muted}>{subtitle}</Text>}
      </View>
      <Icon name="chevron-right" size={18} color={c.muted} />
    </Pressable>
  );
}
export function Toggle({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  return (
    <View style={s.between}>
      <View style={s.grow}>
        <Text style={[s.body, { fontWeight: "600" }]}>{title}</Text>
        {subtitle && <Text style={s.muted}>{subtitle}</Text>}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        disabled={saving}
        onValueChange={async (value) => {
          if (pending.current) return;
          pending.current = true;
          setSaving(true);
          try {
            await onChange(value);
          } catch (e) {
            Alert.alert("Não foi possível salvar", errorMessage(e));
          } finally {
            pending.current = false;
            setSaving(false);
          }
        }}
        trackColor={{ false: "#CFD8D2", true: c.green }}
        thumbColor={c.white}
      />
    </View>
  );
}
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 20,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <View style={s.between}>
      <Text style={[s.body, { flex: 1 }]}>{label}</Text>
      <View style={s.row}>
        <IconButton
          icon="minus"
          label={`Diminuir ${label}`}
          onPress={() => onChange(Math.max(min, value - 1))}
        />
        <Text
          style={[
            s.body,
            { fontWeight: "700", minWidth: 20, textAlign: "center" },
          ]}
        >
          {value}
        </Text>
        <IconButton
          icon="plus"
          label={`Aumentar ${label}`}
          onPress={() => onChange(Math.min(max, value + 1))}
        />
      </View>
    </View>
  );
}
function HomeHeaderMark() {
  const handoff = useContext(SplashHandoffContext);
  const flying = handoff?.flying;
  const laidOut = handoff?.headerLaidOut;
  const visibility = useAnimatedStyle(() => ({
    opacity: flying?.get() ? 0 : 1,
  }));
  useEffect(
    () => () => {
      laidOut?.set(false);
    },
    [laidOut],
  );
  return (
    <Animated.View
      ref={handoff?.headerMark}
      collapsable={false}
      onLayout={() => laidOut?.set(true)}
      style={visibility}
      testID="home-header-mark"
    >
      <BrandMark size={headerMarkSize} radius={headerMarkRadius} />
    </Animated.View>
  );
}

export function BrandHeader({
  showLocation = true,
  home = false,
}: {
  showLocation?: boolean;
  home?: boolean;
}) {
  const nav = useNav(),
    { state } = useStore();
  return (
    <View style={u.brand}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ir para o início"
        onPress={() => nav.reset({ index: 0, routes: [{ name: "Home" }] })}
        style={u.brandLogo}
      >
        {home ? (
          <HomeHeaderMark />
        ) : (
          <BrandMark size={headerMarkSize} radius={headerMarkRadius} />
        )}
      </Pressable>
      {showLocation && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            state.city ? `Alterar cidade, ${state.city}` : "Escolher cidade"
          }
          style={u.location}
          onPress={() => nav.navigate("ChooseCity")}
        >
          <Icon name="map-pin" size={13} />
          <Text numberOfLines={1} ellipsizeMode="tail" style={u.locationText}>
            {state.city || "Escolher cidade"}
          </Text>
          <Icon name="chevron-down" size={13} />
        </Pressable>
      )}
    </View>
  );
}
export function Tabs({
  active = "Home",
  advertiser = false,
}: {
  active?: ScreenName;
  advertiser?: boolean;
}) {
  const nav = useNav();
  const items: [ScreenName, string, IconName][] = advertiser
    ? [
        ["Dashboard", "Negócio", "briefcase"],
        ["ManageReservations", "Reservas", "list"],
        ["Indicators", "Indicadores", "bar-chart-2"],
        ["Account", "Conta", "user"],
      ]
    : [
        ["Home", "Início", "home"],
        ["Map", "Mapa", "map"],
        ["Profile", "Perfil", "user"],
      ];
  return (
    <SafeAreaView
      edges={Platform.OS === "android" ? ["bottom"] : []}
      style={u.tabs}
    >
      {items.map(([screen, title, icon]) => (
        <Pressable
          key={screen}
          accessibilityRole="tab"
          accessibilityLabel={title}
          accessibilityState={{ selected: active === screen }}
          onPress={() =>
            nav.dispatch(
              CommonActions.navigate({ name: screen, pop: screen === "Home" }),
            )
          }
          style={u.tab}
        >
          <View
            style={{
              width: 54,
              height: 32,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor:
                advertiser && active === screen ? c.dark : "transparent",
            }}
          >
            {!advertiser && active === screen ? (
              <FontAwesome
                name={
                  screen === "Profile"
                    ? "user"
                    : screen === "Map"
                      ? "map"
                      : "home"
                }
                size={23}
                color={c.green}
              />
            ) : (
              <Icon
                name={icon}
                size={22}
                color={active === screen ? c.white : c.muted}
              />
            )}
          </View>
          <Text
            style={{
              fontSize: 12,
              color: active === screen ? c.green : c.muted,
              fontWeight: active === screen ? "700" : "400",
            }}
          >
            {title}
          </Text>
        </Pressable>
      ))}
    </SafeAreaView>
  );
}
export const AdvertiserRegistrationContext = React.createContext(false);

export function Page({
  children,
  title,
  subtitle,
  back = true,
  footer,
  tab,
  advertiser,
  brand,
  right,
  scroll = true,
  keyboardAware = false,
  onAdvertisePress,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  back?: boolean;
  footer?: React.ReactNode;
  tab?: ScreenName;
  advertiser?: boolean;
  brand?: boolean;
  right?: React.ReactNode;
  scroll?: boolean;
  keyboardAware?: boolean;
  onAdvertisePress?: () => void;
}) {
  const nav = useNav(),
    { state, storageError, loadError, loading, refresh } = useStore();
  const inRegistration = React.useContext(AdvertiserRegistrationContext);
  const scrollView = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const formHeight = useRef(0);
  const androidForm = keyboardAware && Platform.OS === "android";
  const iosForm = keyboardAware && Platform.OS === "ios";
  const keyboardBehavior = androidForm
    ? "height"
    : Platform.OS === "ios" && !iosForm
      ? "padding"
      : undefined;

  function onFormLayout({ nativeEvent: { layout } }: LayoutChangeEvent) {
    const shrank = layout.height < formHeight.current;
    formHeight.current = layout.height;
    if (!shrank || layout.height <= 0) return;

    const viewport = scrollView.current;
    const content = viewport?.getInnerViewRef();
    const field = TextInput.State.currentlyFocusedInput();
    if (!content || !field || !viewport) return;

    field.measureLayout(content, (_x, top, _width, height) => {
      if (TextInput.State.currentlyFocusedInput() !== field) return;
      const offset = top + height + 16 - formHeight.current;
      if (offset > 0) viewport.scrollTo({ y: offset, animated: true });
    });
  }

  function openAdvertisement() {
    if (onAdvertisePress) {
      onAdvertisePress();
    } else if (inRegistration) {
      scrollView.current?.scrollTo({ y: 0, animated: false });
    } else {
      nav.navigate(state.authenticated ? "BusinessWelcome" : "Advertise");
    }
  }

  return (
    <SafeAreaView
      style={{ flex: 1, minHeight: 0, backgroundColor: c.white }}
      edges={tab && Platform.OS === "android" ? ["top"] : ["top", "bottom"]}
    >
      <View style={u.header}>
        {title ? (
          <>
            {back && (
              <IconButton
                icon="chevron-left"
                label="Voltar"
                onPress={() =>
                  nav.canGoBack() ? nav.goBack() : nav.navigate("Home")
                }
              />
            )}
            <View style={u.headerTitleBlock}>
              <Text numberOfLines={2} style={u.headerTitle}>
                {title}
              </Text>
              {subtitle && (
                <Text numberOfLines={2} style={u.headerSubtitle}>
                  {subtitle}
                </Text>
              )}
            </View>
            {right}
          </>
        ) : brand || tab ? (
          <BrandHeader showLocation={brand} home={tab === "Home"} />
        ) : (
          <View style={s.grow} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Anunciar um estabelecimento"
          accessibilityHint={
            inRegistration && !onAdvertisePress
              ? "Volta ao início desta etapa"
              : undefined
          }
          onPress={openAdvertisement}
          style={[u.advertise, inRegistration && u.advertiseCurrent]}
        >
          <View style={u.advertiseIcon}>
            <Icon name="briefcase" size={15} color={c.yellow} />
          </View>
          <Text style={u.advertiseLabel} maxFontSizeMultiplier={1.4}>
            Anunciar
          </Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1, minHeight: 0 }}
        behavior={keyboardBehavior}
      >
        {!!storageError && <Notice tone="red">{storageError}</Notice>}
        {scroll ? (
          <ScrollView
            ref={scrollView}
            style={{ flex: 1, minHeight: 0, backgroundColor: c.soft }}
            automaticallyAdjustKeyboardInsets={iosForm}
            onLayout={androidForm ? onFormLayout : undefined}
            refreshControl={
              tab ? (
                <RefreshControl
                  refreshing={loading}
                  onRefresh={refresh}
                  tintColor={c.green}
                />
              ) : undefined
            }
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <Entrance
              style={{
                padding: 16,
                gap: 16,
                width: "100%",
                maxWidth: 680,
                alignSelf: "center",
              }}
            >
              {loading && tab !== "Home" && tab !== "Map" && (
                <Skeleton rows={1} />
              )}
              {!!loadError && (
                <View style={[s.card, s.row, { backgroundColor: c.yellow }]}>
                  <Icon name="alert-circle" color={c.amber} />
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[s.body, s.grow]}
                  >
                    {connectionMessage(loadError)}
                  </Text>
                  <IconButton
                    icon="refresh-cw"
                    label="Tentar novamente"
                    onPress={refresh}
                  />
                </View>
              )}
              {children}
            </Entrance>
          </ScrollView>
        ) : (
          <View style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
            {children}
          </View>
        )}
        {footer && <View style={u.footer}>{footer}</View>}
        {tab && <Tabs active={tab} advertiser={advertiser} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const u = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: c.green,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  secondary: {
    backgroundColor: c.white,
    borderWidth: 1,
    borderColor: c.border,
  },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.white,
  },
  fieldWithAction: { paddingRight: 52 },
  fieldAction: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.white,
  },
  smallIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: c.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "center",
    gap: 6,
  },
  brandLogo: {
    width: 44,
    minHeight: 44,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  location: {
    flexDirection: "row",
    gap: 3,
    backgroundColor: c.mint,
    borderRadius: 20,
    minHeight: 44,
    paddingHorizontal: 7,
    paddingVertical: 5,
    flexShrink: 1,
    minWidth: 0,
    alignItems: "center",
  },
  locationText: {
    color: c.green,
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
    minWidth: 0,
  },
  header: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.border,
    backgroundColor: c.white,
  },
  headerTitleBlock: { flex: 1, minWidth: 0 },
  headerTitle: { color: c.dark, fontSize: 16, fontWeight: "700" },
  headerSubtitle: { color: c.muted, fontSize: 12, marginTop: 2 },
  advertise: {
    minHeight: 44,
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingLeft: 6,
    paddingRight: 11,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FFC107",
    backgroundColor: "#FFC107",
  },
  advertiseCurrent: { backgroundColor: c.yellow, borderColor: "#EBD6A6" },
  advertiseIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: c.dark,
    alignItems: "center",
    justifyContent: "center",
  },
  advertiseLabel: { fontSize: 13, color: c.dark, fontWeight: "700" },
  tabs: {
    flexShrink: 0,
    backgroundColor: c.white,
    zIndex: 10,
    elevation: 8,
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: c.border,
    paddingTop: 6,
  },
  tab: {
    flex: 1,
    minHeight: 58,
    alignItems: "center",
    gap: 4,
  },
  footer: {
    flexShrink: 0,
    backgroundColor: c.white,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: c.border,
    gap: 9,
  },
});
