import { useReducedMotion } from "./src/components/Motion";
import { Dialogs } from "./src/components/Dialogs";
import { AdvertiserTermsScreen } from "./src/components/LegalConsent";
import {DisplayProvider} from "./src/components/DisplayMode";
import { EntryGate } from "./src/components/EntryGate";
import { advertiserTermsVersion } from "./src/legal";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { StoreProvider, useStore } from "./src/store";
import { colors } from "./src/theme";
import type { Routes, ScreenName, ScreenProps } from "./src/navigation";
import {
  AdvertiserRegistrationContext,
  Button,
  Notice,
  Page,
} from "./src/components/ui";
import {
  HomeScreen,
  ResultsScreen,
  ProfileScreen,
  FavoritesScreen,
  HelpScreen,
} from "./src/screens/Discover";
import { ChooseCityScreen } from "./src/screens/ChooseCity";
import { DeleteAccountScreen, SettingsScreen } from "./src/screens/Settings";
import {
  BusinessScreen,
  GalleryScreen,
  MapScreen,
} from "./src/screens/Business";
import {
  MenuScreen,
  ProductScreen,
  CartScreen,
  OrderReviewScreen,
  OrderSentScreen,
} from "./src/screens/Menu";
import {
  BookingScreen,
  BookingDetailScreen,
  ReservationsScreen,
} from "./src/screens/Bookings";
import {
  AdvertiseScreen,
  AuthScreen,
  ActivateScreen,
  BusinessWizardScreen,
} from "./src/screens/OnboardingBusiness";
import { AdvertiserPlansScreen, BusinessPlanReviewScreen } from "./src/screens/AdvertiserPlans";
import {
  EditBusinessScreen,
  ManageMenuScreen,
  EditProductScreen,
  ManageRoomsScreen,
  EditRoomScreen,
} from "./src/screens/ManageBusiness";
import { ManageOffersScreen } from "./src/screens/ManageOffers";
import {
  ReviewStatusScreen,
  DashboardScreen,
  ManageReservationsScreen,
  RespondReservationScreen,
  IndicatorsScreen,
  AccountScreen,
  SubscriptionScreen,
} from "./src/screens/Advertiser";
const Stack = createNativeStackNavigator<Routes>();
import { IndicacaoScreen } from "./src/features/indicacao/IndicacaoScreen";
import { Events, EventDetails } from "./src/features/eventos";
import { Buses, BusDetails } from "./src/features/onibus";
import { Services, PublicDirectory, PublicDetails } from "./src/features/publico/Services";
const screens: Record<ScreenName, React.ComponentType<ScreenProps>> = {
  ChooseCity: ChooseCityScreen,
  Home: HomeScreen,
  Results: ResultsScreen,
  Filters: ResultsScreen,
  Map: MapScreen,
  Services, PublicDirectory, PublicDetails,
  Business: BusinessScreen,
  Menu: MenuScreen,
  Product: ProductScreen,
  Cart: CartScreen,
  OrderReview: OrderReviewScreen,
  OrderSent: OrderSentScreen,
  Booking: BookingScreen,
  BookingDetail: BookingDetailScreen,
  Reservations: ReservationsScreen,
  Profile: ProfileScreen,
  Settings: SettingsScreen,
  DeleteAccount: DeleteAccountScreen,
  Favorites: FavoritesScreen,
  Events, EventDetails, Buses, BusDetails,
  Indication: IndicacaoScreen,
  Advertise: AdvertiseScreen,
  Auth: AuthScreen,
  Activate: ActivateScreen,
  BusinessWelcome: AdvertiserPlansScreen,
  BusinessPlanReview: BusinessPlanReviewScreen,
  BusinessWizard: BusinessWizardScreen,
  ReviewStatus: ReviewStatusScreen,
  Dashboard: DashboardScreen,
  EditBusiness: EditBusinessScreen,
  ManageMenu: ManageMenuScreen,
  ManageOffers: ManageOffersScreen,
  EditProduct: EditProductScreen,
  ManageRooms: ManageRoomsScreen,
  EditRoom: EditRoomScreen,
  ManageReservations: ManageReservationsScreen,
  RespondReservation: RespondReservationScreen,
  Indicators: IndicatorsScreen,
  Account: AccountScreen,
  Subscription: SubscriptionScreen,
  Gallery: GalleryScreen,
  Help: HelpScreen,
};
const protectedScreens: ScreenName[] = [
  "Activate",
  "BusinessWizard",
  "ReviewStatus",
  "Dashboard",
  "EditBusiness",
  "ManageMenu",
  "ManageOffers",
  "EditProduct",
  "ManageRooms",
  "EditRoom",
  "ManageReservations",
  "RespondReservation",
  "Indicators",
  "Account",
  "Subscription",
];
const approvedOnly: ScreenName[] = [
  "ManageOffers",
  "ManageReservations",
  "RespondReservation",
  "Indicators",
];
const advertiserRegistrationScreens = new Set<ScreenName>([
  "Advertise",
  "Auth",
  "Activate",
  "BusinessWelcome",
  "BusinessPlanReview",
  "BusinessWizard",
]);
function RoutedScreen(props: ScreenProps) {
  const { state } = useStore();
  const { route, navigation } = props;
  if (protectedScreens.includes(route.name) && !state.authenticated)
    return (
      <Page title="Área do anunciante">
        <Notice>Entre na sua conta para gerenciar seu negócio.</Notice>
        <Button
          title="Entrar"
          onPress={() => navigation.navigate("Auth")}
        />
      </Page>
    );
  const id = route.params?.businessId || state.businessId;
  const b = state.businesses.find((b) => b.id === id);
  if (
    b &&
    protectedScreens.includes(route.name) &&
    !b.owner &&
    route.name !== "Activate"
  )
    return (
      <Page title="Meu negócio">
        <Notice>Você não tem acesso a este negócio.</Notice>
        <Button title="Voltar" onPress={() => navigation.navigate("Account")} />
      </Page>
    );
  if (approvedOnly.includes(route.name) && b?.status !== "Aprovado")
    return (
      <Page title="Aguardando aprovação">
        <Notice>
          O painel de gestão ficará disponível após a aprovação do negócio.
        </Notice>
        <Button
          title="Acompanhar análise"
          onPress={() => navigation.navigate("ReviewStatus")}
        />
      </Page>
    );
  const onboarding = route.name === "Activate" || route.name === "BusinessWizard";
  if (onboarding && state.profile?.advertiserTermsVersion !== advertiserTermsVersion)
    return <AdvertiserTermsScreen />;
  const Component = screens[route.name];
  return (
    <AdvertiserRegistrationContext.Provider
      value={advertiserRegistrationScreens.has(route.name)}
    >
      <Component {...props} />
    </AdvertiserRegistrationContext.Provider>
  );
}
function Navigator({ onReady }: { onReady: () => void }) {
  const reducedMotion = useReducedMotion();
  const { state, ready, loading } = useStore();
  const [navigationReady, setNavigationReady] = useState(false);
  const hasCity = Boolean(state.region && state.city);
  useEffect(() => {
    if (navigationReady && (!hasCity || !loading)) onReady();
  }, [hasCity, loading, navigationReady, onReady]);

  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          gap: 12,
        }}
      >
        <ActivityIndicator color={colors.green} />
        <Text>Preparando seu guia…</Text>
      </View>
    );
  return (
    <NavigationContainer
      documentTitle={{enabled:false}}
      onReady={() => setNavigationReady(true)}
      theme={{
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: colors.white,
          primary: colors.green,
        },
      }}
    >
      <Stack.Navigator
        initialRouteName={hasCity ? (Platform.OS==="web" ? require("./src/components/EntryGate.web").launch.target : "Home") : "ChooseCity"}
        screenOptions={{
          headerShown: false,
          animation: reducedMotion ? "none" : "slide_from_right",
          contentStyle: { backgroundColor: colors.white },
        }}
      >
        {(Object.keys(screens) as ScreenName[]).map((name) => (
          <Stack.Screen key={name} name={name} component={RoutedScreen}
            initialParams={name === "Business" && Platform.OS === "web" && require("./src/components/EntryGate.web").launch.target === "Business"
              ? {businessId: require("./src/components/EntryGate.web").launch.businessId} : undefined} />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.white,
          ...(Platform.OS === "web"
            ? ({ width: "100%", alignSelf: "center" } as const)
            : {}),
        }}
      >
        <DisplayProvider><Dialogs />
        <StatusBar style="dark" />
        <EntryGate>
          {(onReady) => (
            <StoreProvider>
              <Navigator onReady={onReady} />
            </StoreProvider>
          )}
        </EntryGate></DisplayProvider>
      </View>
    </SafeAreaProvider>
  );
}
