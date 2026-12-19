import { useNavigation } from "@react-navigation/native";
import type {
  AdvertiserPlanId,
  AdvertiserPlanSelection,
} from "./domain/advertiserPlans";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
export type ScreenName =
  | "ChooseCity"
  | "Home"
  | "Results"
  | "Filters"
  | "Map"
  | "Services" | "PublicDirectory" | "PublicDetails"
  | "Business"
  | "Menu"
  | "Product"
  | "Cart"
  | "OrderReview"
  | "OrderSent"
  | "Booking"
  | "BookingDetail"
  | "Reservations"
  | "Profile"
  | "Settings"
  | "DeleteAccount"
  | "Favorites"
  | "Events" | "EventDetails" | "Buses" | "BusDetails"
  | "Indication"
  | "Advertise"
  | "Auth"
  | "Activate"
  | "BusinessWelcome"
  | "BusinessPlanReview"
  | "BusinessWizard"
  | "ReviewStatus"
  | "Dashboard"
  | "EditBusiness"
  | "ManageMenu"
  | "ManageOffers"
  | "EditProduct"
  | "ManageRooms"
  | "EditRoom"
  | "ManageReservations"
  | "RespondReservation"
  | "Indicators"
  | "Account"
  | "Subscription"
  | "Gallery"
  | "Help";
export type Params =
  | {
      guideCity?: string;
      publicGroup?: import("./maps/publicPlaces").PublicPlaceGroup;
      place?: import("./features/publico/directory").DirectoryPlace;
      day?: string;
      event?: import("./features/cidade/schema").EventItem;
      line?: import("./features/cidade/schema").Line;
      example?: boolean;
      offline?: boolean;
      businessId?: string;
      productId?: string;
      photoIndex?: number;
      reservationId?: string;
      roomId?: string;
      step?: number;
      message?: string;
      preview?: boolean;
      advertiserPlanId?: AdvertiserPlanId;
      advertiserPlanSelection?: AdvertiserPlanSelection;
      accountSubscription?: boolean;
      loginFromProfile?: boolean;
      signupFromProfile?: boolean;
      authFromSettings?: boolean;
    }
  | undefined;
export type Routes = { [K in ScreenName]: Params };
export type ScreenProps = NativeStackScreenProps<Routes, ScreenName>;
export const useNav = () =>
  useNavigation<NativeStackNavigationProp<Routes, ScreenName>>();
