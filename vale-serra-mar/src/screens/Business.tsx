import { combine, kinds, type Kind } from "../features/publico/service";
import { Details } from "../features/publico/Details";
import { useGuide } from "../features/cidade/service";
import { Status } from "../features/cidade/shared";
import { CollectionState } from "../components/CollectionState";
import { Alert } from "../components/Dialogs";
import { Tap as Pressable } from "../components/Motion";
import React, { useCallback, useMemo, useState } from "react";
import {
  ScrollView,
  Image,
  Linking,
  Platform,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { FontAwesome } from "@expo/vector-icons";
import { photoSource } from "../assets";
import { FavoriteButton } from "../components/FavoriteButton";
import {
  BusinessPhotos,
  PhotoViewer,
  businessPhotos,
} from "../components/BusinessPhotos";
import { LodgingBookingSection } from "../components/LodgingBookingSection";
import { ProductPrice } from "../components/ProductPrice";
import { useStore } from "../store";
import { useNav, type ScreenProps } from "../navigation";
import {
  activeOffer,
  canReserve,
  filterBusinesses,
  isOpen,
  isRestaurant,
  money,
} from "../domain/logic";
import { businessType } from "../domain/categories";
import type { Business } from "../domain/models";
import { catalogFiltersFor } from "../domain/catalog";
import {
  contact,
  directions,
  directionsToPoint,
  openExternal,
} from "../services/external";
import { colors as c, styles as s } from "../theme";
import {
  Badge,
  Button,
  Chip,
  Icon,
  IconButton,
  Notice,
  Page,
  Row,
  Section,
} from "../components/ui";
import { BusinessCard } from "../components/BusinessCard";
import { BusinessMap } from "../components/BusinessMap";
import {
  businessPinColor,
  locatedBusinesses,
  nearbyBusinesses,
  publicPinColor,
  type Coordinates,
  type MapSelection,
} from "../maps/openStreetMap";
import {
  publicPlaceGroups,
  publicPlaceTypes,
  type PublicPlaceGroup,
} from "../maps/publicPlaces";
import { PublicPlacesList } from "../components/PublicPlacesList";
import {
  DeviceLocation,
  type LocationResult,
} from "../components/DeviceLocation";

const kilometers = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const mapLayers = {
  all: "Todos",
  business: "Negócios",
  public: "Público",
} as const;
type MapLayer = keyof typeof mapLayers;
const emptyMapList = [] as const;
const placeGroupKeys = Object.keys(publicPlaceGroups) as PublicPlaceGroup[];

export function MapScreen() {
  const { state } = useStore(),
    nav = useNav();
  const { height } = useWindowDimensions();
  const filters = useMemo(() => catalogFiltersFor(state), [state]);
  const { city, region, query } = filters;
  const located = useMemo(
    () =>
      locatedBusinesses(
        filterBusinesses(state.businesses, filters, query, region),
      ),
    [filters, query, region, state.businesses],
  );
  const guide = useGuide(city);
  const places = useMemo(() => combine(city, region, guide.data), [city, region, guide.data]);
  const [type, setType] = useState<Kind>();
  const groups = useMemo(() => {
    const available = new Set(
      places.map(({ category }) => publicPlaceTypes[category].group),
    );
    return placeGroupKeys.filter((key) => available.has(key));
  }, [places]);
  const [layer, setLayer] = useState<MapLayer>("all");
  const [publicGroup, setPublicGroup] = useState<PublicPlaceGroup>();
  const [selection, setSelection] = useState<MapSelection>();
  const activeGroup =
    publicGroup && groups.includes(publicGroup) ? publicGroup : undefined;
  const businesses = layer === "public" ? emptyMapList : located;
  const publicPlaces = useMemo(() => {
    if (layer === "business") return emptyMapList;
    if (layer === "public" && type) return places.filter(p => p.category === type);
    if (layer !== "public" || !activeGroup) return places;
    return places.filter(
      ({ category }) => publicPlaceTypes[category].group === activeGroup,
    );
  }, [activeGroup, layer, places, type]);
  const selected =
    selection?.kind === "business"
      ? businesses.find((b) => b.id === selection.id)
      : undefined;
  const selectedPlace =
    selection?.kind === "public"
      ? publicPlaces.find((place) => place.id === selection.id)
      : undefined;
  const total = businesses.length + publicPlaces.length;
  const [position, setPosition] = useState<Coordinates>();
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<
    "permission" | "unavailable"
  >();
  const nearby = useMemo(
    () =>
      position ? nearbyBusinesses(state.businesses, position).slice(0, 6) : [],
    [position, state.businesses],
  );
  const finishLocation = useCallback((result: LocationResult) => {
    setLocating(false);
    if ("position" in result) {
      setPosition(result.position);
      setLocationError(undefined);
    } else {
      setLocationError(result.error);
    }
  }, []);

  function changeLayer(nextLayer: MapLayer) {
    setLayer(nextLayer);
    setSelection(undefined);
  }

  function changePublicGroup(group?: PublicPlaceGroup) {
    setType(undefined);
    setPublicGroup(group);
    setSelection(undefined);
  }

  function locate() {
    setLocationError(undefined);
    setLocating(true);
  }

  return (
    <Page
      title="Mapa do guia"
      subtitle={city || region || "Todas as regiões"}
      tab="Map"
      right={
        <IconButton
          icon="map-pin"
          label="Trocar cidade"
          onPress={() => nav.navigate("ChooseCity")}
        />
      }
    >
      <View
        style={[
          s.row,
          {
            backgroundColor: c.white,
            borderRadius: 24,
            padding: 4,
            gap: 4,
            flexWrap: "wrap",
          },
        ]}
      >
        {(Object.keys(mapLayers) as MapLayer[]).map((key) => (
          <Chip
            key={key}
            title={mapLayers[key]}
            selected={layer === key}
            onPress={() => changeLayer(key)}
          />
        ))}
      </View>
      {layer === "public" && <>
        <Row title="Horários de ônibus" icon="clock" onPress={()=>nav.navigate("Buses",{guideCity:city||state.city})}/>
        <Status result={guide} />
      </>}
      {layer === "public" && groups.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Categorias de locais públicos"
          contentContainerStyle={{ gap: 8 }}
        >
          <Chip
            title="Todas as categorias"
            selected={!activeGroup && !type}
            onPress={() => changePublicGroup()}
          />
          {(Object.keys(kinds) as Kind[]).map(key=>
            <Chip key={key} title={kinds[key][0]} selected={type===key} onPress={()=>{changePublicGroup();setType(type===key?undefined:key)}}/>)}
          {groups.map((group) => (
            <Chip
              key={group}
              title={publicPlaceGroups[group]}
              selected={activeGroup === group}
              onPress={() => changePublicGroup(group)}
            />
          ))}
        </ScrollView>
      )}
      <View
        style={[
          mapStyles.viewport,
          { height: Math.max(230, Math.min(480, height * 0.48)) },
        ]}
      >
        <BusinessMap
          businesses={businesses}
          publicPlaces={publicPlaces}
          city={city}
          region={region}
          onSelect={setSelection}
        />
      </View>
      <View style={s.wrap}>
        {businesses.length > 0 && (
          <View style={mapStyles.legendItem}>
            <View
              style={[
                mapStyles.legendPin,
                { backgroundColor: businessPinColor },
              ]}
            />
            <Text style={s.muted}>Negócios</Text>
          </View>
        )}
        {publicPlaces.length > 0 && (
          <View style={mapStyles.legendItem}>
            <View
              style={[
                mapStyles.legendPin,
                { backgroundColor: publicPinColor, borderRadius: 3 },
              ]}
            />
            <Text style={s.muted}>Locais públicos</Text>
          </View>
        )}
      </View>
      <View style={s.between}>
        <Text accessibilityLiveRegion="polite" style={[s.heading, s.grow]}>
          {total === 1 ? "1 lugar no mapa" : `${total} lugares no mapa`}
        </Text>
        {layer !== "public" && (
          <Chip title="Ver negócios" onPress={() => nav.navigate("Results")} />
        )}
      </View>
      {layer === "public" ? (
        total === 0 && (
          <Notice>Nenhum local público mapeado nesta seleção.</Notice>
        )
      ) : (
        <CollectionState
          empty={!total}
          title="Nenhum local com coordenadas nesta seleção"
        />
      )}
      {locating && <DeviceLocation onResult={finishLocation} />}
      {(selected || selectedPlace) && (
        <Section
          title="Local selecionado"
          action="Limpar seleção"
          onPress={() => setSelection(undefined)}
        />
      )}
      {selected && (
        <>
          <BusinessCard business={selected} />
          <Button
            title="Como chegar"
            icon="navigation"
            onPress={() => directions(selected)}
          />
        </>
      )}
      {selectedPlace && (
        <View style={[s.card, mapStyles.placeCard]}>
          <Text style={s.heading}>{selectedPlace.name}</Text>
          <Text style={s.muted}>
            {publicPlaceTypes[selectedPlace.category].label} ·{" "}
            {selectedPlace.city}
          </Text>
          <Details place={selectedPlace}/>
          <Button
            title="Como chegar"
            icon="navigation"
            onPress={() => directionsToPoint(selectedPlace)}
          />
        </View>
      )}
      {layer === "public" && publicPlaces.length > 0 && (
        <PublicPlacesList
          key={[city, region, activeGroup, type].join("/")}
          places={publicPlaces}
          hidden={!!selectedPlace}
          onSelect={({ id }) => setSelection({ kind: "public", id })}
        />
      )}
      {layer === "all" &&
        !selected &&
        !selectedPlace &&
        publicPlaces.length > 0 && (
          <Section
            title="Locais públicos"
            action="Ver lista"
            onPress={() => changeLayer("public")}
          />
        )}
      {!selected && !selectedPlace && layer !== "public" && (
        <>
          <Section title="Perto de você" />
          {!position && !locationError && (
            <Text style={s.muted}>
              Use sua localização para encontrar os estabelecimentos mais
              próximos.
            </Text>
          )}
          {!!locationError && (
            <Notice tone="amber">
              {locationError === "permission"
                ? Platform.OS === "android"
                  ? "Permita a localização precisa nas configurações do app para calcular as distâncias."
                  : "Permita o acesso à localização e tente novamente."
                : "Não foi possível obter sua localização. Verifique se ela está ativada e tente de novo."}
            </Notice>
          )}
          {locationError === "permission" && Platform.OS !== "web" && (
            <Button
              secondary
              title="Abrir configurações"
              icon="settings"
              onPress={() => Linking.openSettings()}
            />
          )}
          <Button
            secondary
            title={
              position ? "Atualizar localização" : "Usar minha localização"
            }
            icon="navigation"
            loading={locating}
            onPress={locate}
          />
          {!!position && (
            <Text style={s.muted}>
              {nearby.length
                ? "Distâncias aproximadas em linha reta."
                : "Nenhum estabelecimento do guia tem coordenadas cadastradas."}
            </Text>
          )}
          {nearby.map(({ business, distance }) => (
            <BusinessCard
              key={business.id}
              business={business}
              distanceLabel={
                distance < 0.1
                  ? "Menos de 0,1 km"
                  : `${kilometers.format(distance)} km`
              }
            />
          ))}
        </>
      )}
    </Page>
  );
}

const mapStyles = StyleSheet.create({
  viewport: { borderRadius: 24, overflow: "hidden", backgroundColor: c.mint },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 8,
  },
  legendPin: { width: 11, height: 11, borderRadius: 6 },
  placeCard: { gap: 8 },
});

function hasBanner(business: Business) {
  return (
    business.segment !== "Hospedagem" &&
    Boolean(business.highlights?.home || business.highlights?.explore)
  );
}

export function BusinessScreen({ route }: ScreenProps) {
  const { state } = useStore(),
    nav = useNav();
  const b = state.businesses.find((b) => b.id === route.params?.businessId);
  const [allHours, setAllHours] = useState(false);
  if (
    !b ||
    (b.status !== "Aprovado" &&
      !(route.params?.preview && state.authenticated && b.owner))
  )
    return (
      <Page title="Estabelecimento">
        <Notice>Este estabelecimento não está disponível.</Notice>
      </Page>
    );
  const hotel = b.segment === "Hospedagem",
    restaurant = isRestaurant(b.segment),
    reservationsAvailable = canReserve(b);
  const lodgingDetails = hotel ? b.lodgingBookingInfo : undefined;
  const reservationMessage = lodgingDetails
    ? "Olá! Encontrei a hospedagem no Vale, Serra e Mar. Gostaria de consultar disponibilidade e valores."
    : undefined;
  const { cnpj, email } = b.publicInfo ?? {};
  const infoTitle =
    b.lodgingType === "Pousadas"
      ? "Informações da pousada"
      : "Informações do estabelecimento";
  const checkTimes = hotel && !lodgingDetails && !!b.checkIn && !!b.checkOut;
  const showHours = !hotel || b.hours.some((hour) => hour.open);
  const address = [
    b.address,
    b.number,
    b.district,
    b.city && `${b.city} - SP`,
    b.cep && `CEP ${b.cep}`,
  ]
    .filter(Boolean)
    .join(", ");
  const offers =
    b.status === "Aprovado"
      ? state.products.filter(
          (product) => product.businessId === b.id && activeOffer(product),
        )
      : [];
  const photos = businessPhotos(b);
  const openPhoto = (photoIndex: number) =>
    nav.navigate("Gallery", {
      businessId: b.id,
      photoIndex,
      preview: route.params?.preview,
    });
  return (
    <Page
      title={b.name}
      right={
        <IconButton
          icon="share-2"
          label="Compartilhar"
          onPress={() => {
            Share.share({
              message: `Conheça ${b.name}, em ${b.city}, no Vale, Serra e Mar.`,
            }).catch(() => {});
          }}
        />
      }
      footer={
        route.params?.preview ? undefined : (
          <>
            {restaurant && (
              <Button
                title="Ver cardápio e pedir"
                icon="book-open"
                onPress={() => nav.navigate("Menu", { businessId: b.id })}
              />
            )}
            {reservationsAvailable && (
              <Button
                title={hotel ? "Solicitar reserva" : "Reservar mesa"}
                icon="calendar"
                secondary={restaurant}
                onPress={() => nav.navigate("Booking", { businessId: b.id })}
              />
            )}
            {!restaurant && !reservationsAvailable && (
              <Button
                title={
                  lodgingDetails && b.phone
                    ? "Consultar reserva pelo WhatsApp"
                    : "Entrar em contato"
                }
                icon="message-circle"
                onPress={() => contact(b, reservationMessage)}
              />
            )}
          </>
        )
      }
    >
      {route.params?.preview && (
        <Notice>Prévia do seu anúncio. Publicação depende da aprovação.</Notice>
      )}
      {photos.length > 0 && (
        <BusinessPhotos
          key={b.id}
          photos={photos}
          onOpen={openPhoto}
          changeCover={!hasBanner(b)}
        />
      )}
      <View style={[s.card, s.row]}>
        {hotel && !!b.logo && (
          <Image
            source={photoSource(b.logo)}
            accessibilityLabel={`Logotipo de ${b.name}`}
            style={{
              width: 68,
              height: 68,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.white,
            }}
            resizeMode="contain"
          />
        )}
        <View style={s.grow}>
          <Text style={s.eyebrow}>{businessType(b).label}</Text>
          <Text style={s.title}>{b.name}</Text>
          <Text style={s.muted}>
            {b.address}, {b.number} · {b.city}
          </Text>
        </View>
        <View style={{ gap: 6 }}>
          {(cnpj || email) && (
            <IconButton
              icon="info"
              label={infoTitle}
              onPress={() =>
                Alert.alert(
                  infoTitle,
                  [
                    cnpj &&
                      `CNPJ\n${cnpj.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5")}`,
                    email && `E-mail\n${email}`,
                  ]
                    .filter(Boolean)
                    .join("\n\n"),
                  [
                    { text: "Fechar", style: "cancel" },
                    ...(email
                      ? [
                          {
                            text: "Enviar e-mail",
                            onPress: () =>
                              openExternal(
                                `mailto:${encodeURIComponent(email).replace("%40", "@")}`,
                              ),
                          },
                        ]
                      : []),
                  ],
                )
              }
            />
          )}
          <FavoriteButton business={b} />
        </View>
      </View>
      {checkTimes && (
        <Badge text={`Check-in ${b.checkIn} · Check-out ${b.checkOut}`} />
      )}
      {!hotel && (
        <Badge text={isOpen(b) ? "Aberto agora" : "Confira os horários"} />
      )}
      {restaurant && !reservationsAvailable && (
        <Notice tone="amber">
          Este estabelecimento não disponibiliza reservas de mesa pelo app.
        </Notice>
      )}
      <View style={styles.contactActions}>
        {(
          [
            {
              title: "WhatsApp",
              icon: "whatsapp",
              action: () => contact(b, reservationMessage),
            },
            {
              title: "Ligar",
              icon: "phone",
              action: () =>
                b.phone
                  ? openExternal(`tel:${b.phone.replace(/\D/g, "")}`)
                  : contact(b),
            },
            { title: "Rota", icon: "navigation", action: () => directions(b) },
            {
              title: "Fotos",
              icon: "image",
              action: () => openPhoto(0),
            },
          ] as const
        )
          .filter(({ title }) => title !== "Fotos" || photos.length > 0)
          .map((item) => (
            <Pressable
              key={item.title}
              accessibilityRole="button"
              onPress={item.action}
              style={styles.contactButton}
            >
              {item.icon === "whatsapp" ? (
                <FontAwesome name="whatsapp" size={26} color={c.green} />
              ) : (
                <Icon name={item.icon} size={24} />
              )}
              <Text style={styles.contactLabel}>{item.title}</Text>
            </Pressable>
          ))}
      </View>
      {lodgingDetails && (
        <LodgingBookingSection business={b} details={lodgingDetails} />
      )}
      {offers.length > 0 && (
        <>
          <Section title="Ofertas" />
          {offers.map((product) => (
            <Pressable
              key={product.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver oferta de ${product.name}`}
              style={[s.card, s.row]}
              onPress={() => {
                if (restaurant) {
                  nav.navigate("Product", { productId: product.id });
                } else {
                  return contact(
                    b,
                    `Olá! Vi a oferta de ${product.name} no Vale, Serra e Mar. Podem me passar mais informações?`,
                  );
                }
              }}
            >
              {!!product.photo && (
                <Image source={photoSource(product.photo)} style={s.thumb} />
              )}
              <View style={[s.grow, { gap: 4 }]}>
                <Text style={s.heading}>{product.name}</Text>
                {!!product.description && (
                  <Text style={s.muted}>{product.description}</Text>
                )}
                <ProductPrice product={product} />
              </View>
              <Icon name={restaurant ? "chevron-right" : "message-circle"} />
            </Pressable>
          ))}
        </>
      )}
      <Section title="Sobre" />
      <Text style={s.body}>{b.description}</Text>
      {b.amenities.length > 0 && (
        <>
          <Section title={hotel ? "Comodidades" : "Serviços"} />
          <View style={s.wrap}>
            {b.amenities.map((a) => (
              <Badge key={a} text={a} />
            ))}
          </View>
        </>
      )}
      {hotel && b.rooms.length > 0 && (
        <>
          <Section title="Acomodações" />
          {b.rooms.map((room) => (
            <Pressable
              key={room.id}
              accessibilityRole="button"
              onPress={() =>
                !route.params?.preview &&
                nav.navigate("Booking", { businessId: b.id, roomId: room.id })
              }
              style={[s.card, s.row]}
            >
              <Image
                source={photoSource(room.photo)}
                style={{ width: 104, height: 86, borderRadius: 12 }}
              />
              <View style={s.grow}>
                <Text style={[s.body, { fontWeight: "700" }]}>{room.name}</Text>
                <Text style={s.muted}>
                  Até {room.guests} hóspedes · {room.description}
                </Text>
                <Text style={[s.body, { color: c.green, fontWeight: "700" }]}>
                  {money(room.price)} / noite
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      )}
      {showHours && (
        <>
          <Section
            title="Funcionamento"
            action={allHours ? "Recolher" : "Ver todos"}
            onPress={() => setAllHours(!allHours)}
          />
          {(allHours ? b.hours : b.hours.slice(0, 1)).map((h) => (
            <View style={s.between} key={h.day}>
              <Text style={s.body}>{h.day}</Text>
              <Text style={s.muted}>
                {h.open ? `${h.from} às ${h.to}` : "Fechado"}
              </Text>
            </View>
          ))}
        </>
      )}
      <Row
        title="Endereço e mapa"
        subtitle={address}
        icon="map-pin"
        onPress={() => directions(b)}
      />
      {b.instagram && (
        <Button
          secondary
          title="Ver Instagram"
          onPress={() =>
            openExternal(
              `https://instagram.com/${b.instagram.replace(/^@/, "")}`,
            )
          }
        />
      )}
    </Page>
  );
}
export function GalleryScreen({ route }: ScreenProps) {
  const { state } = useStore();
  const b = state.businesses.find((b) => b.id === route.params?.businessId);
  if (
    !b ||
    (b.status !== "Aprovado" &&
      !(route.params?.preview && state.authenticated && b.owner))
  ) {
    return (
      <Page title="Fotos">
        <Notice>Este estabelecimento não está disponível.</Notice>
      </Page>
    );
  }
  const photos = businessPhotos(b);
  if (!photos.length) {
    return (
      <Page title="Fotos">
        <Notice>Este estabelecimento ainda não tem fotos.</Notice>
      </Page>
    );
  }
  return (
    <Page title="Fotos" subtitle={b.name} scroll={false}>
      <PhotoViewer
        photos={photos}
        initialIndex={route.params?.photoIndex ?? 0}
        banner={hasBanner(b)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  contactActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  contactButton: {
    flexBasis: 68,
    flexGrow: 1,
    minHeight: 76,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: c.white,
    borderWidth: 1,
    borderColor: c.border,
    gap: 6,
  },
  contactLabel: {
    color: c.dark,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
});
