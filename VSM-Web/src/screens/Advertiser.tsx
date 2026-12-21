import { GuideHero } from "../features/guide/GuideHero";
import { AdvertiserTermsCard } from "../components/LegalConsent";
import { advertiserTermsVersion } from "../legal";
import { Alert } from "../components/Dialogs";
import { ApiError, errorMessage } from "../api/client";
import { repository, type AdvertiserBillingPlan } from "../api/repository";
import { useRemote, RemoteStatus } from "../components/RemoteStatus";
import React, { useEffect, useState } from "react";
import { AppState, Platform, Text, View } from "react-native";
import { uid, useStore } from "../store";
import { useNav, type ScreenProps } from "../navigation";
import { money, isRestaurant, displayDate, dateKey } from "../domain/logic";
import { businessType } from "../domain/categories";
import type { ReviewStatus } from "../domain/models";
import { colors as c, styles as s } from "../theme";
import {
  Badge,
  Button,
  Chip,
  Field,
  Icon,
  Notice,
  Page,
  Row,
  Section,
  Toggle,
} from "../components/ui";
import { DateField } from "../components/FormFields";
import { openExternal } from "../services/external";
import type { AdvertiserPlanSelection } from "../domain/advertiserPlans";
import { startBusinessRegistration } from "./AdvertiserPlans";
export function ReviewStatusScreen({ route }: ScreenProps) {
  const { state } = useStore(),
    nav = useNav();
  const b = state.businesses.find(
    (b) => b.id === (route.params?.businessId || state.businessId),
  );
  if (!b)
    return (
      <Page title="Status">
        <Button
          title="Cadastrar negócio"
          onPress={() => nav.navigate("BusinessWelcome")}
        />
      </Page>
    );
  return (
    <Page
      title="Status do cadastro"
      subtitle={b.name}
      tab="Dashboard"
      advertiser
    >
      <View style={{ alignItems: "center", gap: 16, paddingVertical: 30 }}>
        <View
          style={{ padding: 26, borderRadius: 50, backgroundColor: c.yellow }}
        >
          <Icon name="file-text" size={36} />
        </View>
        <Text style={[s.title, { textAlign: "center" }]}>
          {b.status === "Em análise" ? "Cadastro em análise" : b.status}
        </Text>
        <Badge text={b.status} />
      </View>
      <Notice tone={b.status === "Correções solicitadas" ? "amber" : "blue"}>
        {b.correction || "Seu cadastro está sendo acompanhado pela plataforma."}
      </Notice>
      <Section title="Etapas do cadastro" />
      {[
        "Dados do estabelecimento",
        "Localização e contatos",
        "Funcionamento",
        "Fotos",
        isRestaurant(b.segment) ? "Cardápio" : "Produtos e serviços",
      ].map((title, step) => (
        <Row
          key={title}
          title={title}
          icon="check-circle"
          onPress={() =>
            nav.navigate("BusinessWizard", { businessId: b.id, step })
          }
        />
      ))}
      <Button
        secondary
        title="Ver prévia do anúncio"
        icon="eye"
        onPress={() =>
          nav.navigate("Business", { businessId: b.id, preview: true })
        }
      />
      {b.status === "Correções solicitadas" && (
        <Button
          title="Corrigir e reenviar"
          onPress={() => nav.navigate("BusinessWizard", { businessId: b.id })}
        />
      )}
      <Row
        title="Assinatura"
        icon="credit-card"
        onPress={() => nav.navigate("Subscription", { businessId: b.id })}
      />
    </Page>
  );
}
export function DashboardScreen() {
  const { state, setTableReservations } = useStore(),
    nav = useNav();
  const b = state.businesses.find((b) => b.id === state.businessId);
  if (!b)
    return (
      <Page brand tab="Dashboard" advertiser>
        <Text style={s.title}>Meu negócio</Text>
        <Notice>
          Escolha um plano de anúncio e pague para liberar o cadastro do
          estabelecimento.
        </Notice>
        <Button
          title="Ver planos de anúncio"
          onPress={() => nav.navigate("BusinessWelcome")}
        />
        <Row
          title="Assinatura"
          subtitle="Acompanhe o pagamento ou continue o cadastro"
          icon="credit-card"
          onPress={() =>
            nav.navigate("Subscription", { accountSubscription: true })
          }
        />
      </Page>
    );
  if (b.status !== "Aprovado")
    return (
      <ReviewStatusScreen
        route={{
          key: "status",
          name: "ReviewStatus",
          params: { businessId: b.id },
        }}
        navigation={nav}
      />
    );
  const requests = state.reservations.filter((r) => r.businessId === b.id),
    pending = requests.filter((r) => r.status === "Pendente").length;
  return (
    <Page brand tab="Dashboard" advertiser>
      <GuideHero
        label={`Painel do anunciante · ${businessType(b).label}`}
        title={b.name}
      />
      <View style={s.row}>
        <Badge text="Publicado" />
        <Button
          secondary
          title="Ver como visitante"
          onPress={() => nav.navigate("Business", { businessId: b.id })}
        />
      </View>
      {pending > 0 && (
        <Notice tone="amber">
          {pending} solicitações aguardando resposta.
        </Notice>
      )}
      <Section title="Neste aparelho" />
      <View style={s.row}>
        <View style={[s.card, s.grow]}>
          <Icon name="calendar" />
          <Text style={s.title}>{requests.length}</Text>
          <Text style={s.muted}>Solicitações</Text>
        </View>
        <View style={[s.card, s.grow]}>
          <Icon name="check-circle" />
          <Text style={s.title}>
            {requests.filter((r) => r.status === "Confirmada").length}
          </Text>
          <Text style={s.muted}>Confirmadas</Text>
        </View>
      </View>
      <Section title="Gerenciar" />
      {isRestaurant(b.segment) && (
        <View style={s.card}>
          <Toggle
            title="Aceitar reservas de mesa"
            subtitle={
              b.acceptsReservations
                ? "Visitantes podem solicitar uma mesa pelo app."
                : "Reservas de mesa estão desativadas para visitantes."
            }
            value={b.acceptsReservations}
            onChange={(value) => setTableReservations(b.id, value)}
          />
        </View>
      )}
      <Row
        title={isRestaurant(b.segment) ? "Cardápio" : "Produtos e serviços"}
        subtitle="Categorias, itens e preços"
        icon="book-open"
        onPress={() => nav.navigate("ManageMenu", { businessId: b.id })}
      />
      <Row
        title="Ofertas"
        subtitle="Publique preços promocionais por tempo definido"
        icon="tag"
        onPress={() => nav.navigate("ManageOffers", { businessId: b.id })}
      />
      {b.segment === "Hospedagem" && (
        <Row
          title="Acomodações"
          subtitle={`${b.rooms.length} opções de hospedagem`}
          icon="home"
          onPress={() => nav.navigate("ManageRooms")}
        />
      )}
      {(b.acceptsReservations || requests.length > 0) && (
        <Row
          title="Solicitações de reservas"
          subtitle={`${pending} pendentes`}
          icon="calendar"
          onPress={() => nav.navigate("ManageReservations")}
        />
      )}
      <Row
        title="Editar estabelecimento"
        subtitle="Informações, contatos e horários"
        icon="edit-2"
        onPress={() => nav.navigate("EditBusiness")}
      />
      <Row
        title="Fotos"
        subtitle="Capa, logotipo e galeria"
        icon="image"
        onPress={() => nav.navigate("EditBusiness", { step: 3 })}
      />
      <Row
        title="Assinatura"
        subtitle="Situação da participação"
        icon="credit-card"
        onPress={() => nav.navigate("Subscription")}
      />
    </Page>
  );
}
export function ManageReservationsScreen() {
  const { state } = useStore(),
    nav = useNav();
  const b = state.businesses.find((b) => b.id === state.businessId);
  const [status, setStatus] = useState("Pendente"),
    [day, setDay] = useState("");
  const reservations = state.reservations.filter(
    (r) =>
      r.businessId === b?.id &&
      (status === "Todas" || r.status === status) &&
      (!day || (r.start <= day && r.end >= day)),
  );
  return (
    <Page
      title="Solicitações de reserva"
      subtitle={b?.name}
      tab="ManageReservations"
      advertiser
    >
      <Notice>
        Agenda de solicitações com confirmação manual. As datas selecionadas
        filtram os pedidos recebidos.
      </Notice>
      <DateField
        label="Filtrar pela data da reserva"
        start={day}
        pastAllowed
        onChange={setDay}
      />
      {!!day && (
        <Button
          secondary
          title={`Limpar data · ${displayDate(day)}`}
          onPress={() => setDay("")}
        />
      )}
      <View style={s.wrap}>
        {["Todas", "Pendente", "Confirmada", "Recusada", "Cancelada"].map(
          (name) => (
            <Chip
              key={name}
              title={name}
              selected={status === name}
              onPress={() => setStatus(name)}
            />
          ),
        )}
      </View>
      {reservations.map((r) => (
        <Row
          key={r.id}
          title={`${r.name} · ${displayDate(r.start)}`}
          subtitle={`${r.roomName} · ${r.status}`}
          icon="calendar"
          onPress={() =>
            nav.navigate("RespondReservation", { reservationId: r.id })
          }
        />
      ))}
      {reservations.length === 0 && (
        <Notice>
          Nenhuma solicitação com esses filtros. Novas reservas aparecerão aqui
          quando forem recebidas.
        </Notice>
      )}
    </Page>
  );
}
export function RespondReservationScreen({ route }: ScreenProps) {
  const { state, respondReservation } = useStore(),
    nav = useNav();
  const r = state.reservations.find(
    (r) =>
      r.id === route.params?.reservationId && r.businessId === state.businessId,
  );
  const [reply, setReply] = useState(r?.reply || ""),
    [error, setError] = useState("");
  if (!r)
    return (
      <Page title="Solicitação">
        <Notice>Solicitação não encontrada para este negócio.</Notice>
      </Page>
    );
  const respond = async (status: "Confirmada" | "Recusada") => {
    if (status === "Recusada" && !reply.trim())
      return setError("Informe o motivo da recusa para o visitante.");
    await respondReservation(r.id, status, reply.trim());
    nav.goBack();
  };
  return (
    <Page
      title={`Solicitação ${r.id.slice(-6)}`}
      footer={
        r.status === "Pendente" ? (
          <View style={s.row}>
            <View style={s.grow}>
              <Button
                secondary
                title="Recusar"
                onPress={() => respond("Recusada")}
              />
            </View>
            <View style={{ flex: 2 }}>
              <Button
                title="Confirmar reserva"
                onPress={() => respond("Confirmada")}
              />
            </View>
          </View>
        ) : undefined
      }
    >
      <Badge text={r.status} />
      <View style={s.card}>
        <Text style={s.heading}>{r.name}</Text>
        <Text style={s.muted}>{r.phone}</Text>
        <Text style={s.body}>
          {r.adults} adultos · {r.children} crianças
        </Text>
      </View>
      <View style={s.card}>
        <Text style={s.label}>{r.roomName}</Text>
        <Text style={s.body}>
          {displayDate(r.start)}
          {r.kind === "hospedagem"
            ? ` a ${displayDate(r.end)}`
            : ` às ${r.time}`}
        </Text>
        {r.kind === "hospedagem" && (
          <Text style={s.label}>Valor estimado · {money(r.estimate)}</Text>
        )}
        <Text style={s.muted}>{r.notes || "Sem observações."}</Text>
      </View>
      <Notice tone="amber">
        Confira a disponibilidade antes de confirmar. O visitante acompanhará
        sua resposta pelo aplicativo.
      </Notice>
      <Field
        label="Mensagem para o visitante"
        value={reply}
        onChangeText={setReply}
        multiline
        editable={r.status === "Pendente"}
      />
      {error && <Notice tone="red">{error}</Notice>}
    </Page>
  );
}
export function IndicatorsScreen() {
  const { state } = useStore();
  const [period, setPeriod] = useState(30);
  const data = useRemote(
    () => repository.metrics(state.businessId, period),
    [state.businessId, period],
  );
  return (
    <Page brand tab="Indicators" advertiser>
      <Text style={s.title}>Seu negócio em números</Text>
      <View style={s.row}>
        {[7, 30, 90].map((days) => (
          <Chip
            key={days}
            title={`${days} dias`}
            selected={period === days}
            onPress={() => setPeriod(days)}
          />
        ))}
      </View>
      <RemoteStatus resource={data} />
      {data.value && (
        <View style={s.wrap}>
          {[
            ["Visualizações", data.value.views],
            ["Contatos", data.value.contacts],
            ["Solicitações", data.value.requests],
            ["Confirmadas", data.value.confirmed],
          ].map(([label, value]) => (
            <View
              key={label}
              style={[s.card, { width: "47%", backgroundColor: c.soft }]}
            >
              <Text style={s.title}>{value}</Text>
              <Text style={s.muted}>{label}</Text>
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}
export function AccountScreen() {
  const { state, update, logout } = useStore(),
    nav = useNav();
  const businesses = state.businesses.filter((b) => b.owner);
  return (
    <Page brand tab="Account" advertiser>
      <Text style={s.title}>Conta</Text>
      <View style={[s.card, { backgroundColor: c.soft }]}>
        <Text style={s.heading}>{state.profile?.name}</Text>
        <Text style={s.muted}>{state.profile?.email}</Text>
      </View>
      <Section title="Usar o app como" />
      <View style={s.row}>
        <Chip title="Visitante" onPress={() => nav.navigate("Home")} />
        <Chip
          title="Anunciante"
          selected
          onPress={() => nav.navigate("Dashboard")}
        />
      </View>
      <Section title="Meus negócios" />
      {businesses.map((b) => (
        <Row
          key={b.id}
          title={b.name}
          subtitle={b.status}
          icon="briefcase"
          onPress={() => {
            update((s) => ({ ...s, businessId: b.id }));
            nav.navigate("Dashboard");
          }}
        />
      ))}
      <Button
        secondary
        title="Cadastrar outro negócio"
        icon="plus"
        onPress={() => nav.navigate("BusinessWelcome")}
      />
      <Row
        title="Assinatura"
        icon="credit-card"
        onPress={() => nav.navigate("Subscription")}
      />
      <Row
        title="Configurações"
        icon="settings"
        onPress={() => nav.navigate("Settings")}
      />

      <Row
        title="Ajuda para anunciantes"
        icon="help-circle"
        onPress={() => nav.navigate("Help")}
      />
      <Button
        secondary
        title="Sair da conta"
        onPress={async () => {
          await logout();
          nav.reset({ index: 0, routes: [{ name: "Home" }] });
        }}
      />
    </Page>
  );
}
export function SubscriptionScreen({ route }: ScreenProps) {
  const store = useStore();
  const nav = useNav();
  const selection = route.params?.advertiserPlanSelection;
  const business = store.state.businesses.find(
    (b) =>
      b.owner && b.id === (route.params?.businessId ?? store.state.businessId),
  );
  const businessId =
    route.params?.accountSubscription || business?.id.startsWith("draft-")
      ? undefined
      : business?.id;
  return (
    <SubscriptionDetails
      key={businessId ?? "account"}
      businessId={businessId}
      selectedPlan={selection?.planId}
      onRegister={(planId) =>
        startBusinessRegistration(
          nav,
          store,
          selection?.planId === planId ? selection : { planId, highlights: [] },
        )
      }
    />
  );
}

function SubscriptionDetails({
  businessId,
  selectedPlan,
  onRegister,
}: {
  businessId?: string;
  selectedPlan?: AdvertiserPlanSelection["planId"];
  onRegister: (planId: AdvertiserPlanSelection["planId"]) => void;
}) {
  const nav = useNav();
  const directCheckout =
    Platform.OS === "android" &&
    process.env.EXPO_PUBLIC_VSM_ASAAS_DIRECT_CHECKOUT === "1";
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState("");
  const data = useRemote(async () => {
    const [subscription, billing] = await Promise.all([
      businessId ? repository.subscription(businessId) : null,
      repository.advertiserBilling(businessId).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }),
    ]);
    return { subscription, billing };
  }, [businessId]);
  const billing = data.value?.billing;
  const subscription = data.value?.subscription ?? billing?.subscription;
  const registrationPlan = billing?.canRegister
    ? billing.subscription?.planId
    : null;
  const plans = selectedPlan
    ? billing?.plans.filter((plan) => plan.id === selectedPlan)
    : billing?.plans;
  const { state } = useStore();
  const needsTerms =
    !businessId &&
    state.profile?.advertiserTermsVersion !== advertiserTermsVersion;

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active" && nav.isFocused()) void data.reload();
    });
    return () => listener.remove();
  }, [data.reload, nav]);

  async function paymentAction(action: () => Promise<unknown>) {
    setPending(true);
    setActionError("");
    try {
      await action();
      await data.reload();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  function confirmPlan(plan: AdvertiserBillingPlan) {
    const period = plan.id === "monthly" ? "mês" : "ano";
    Alert.alert(
      "Assinar plano " + plan.label.toLowerCase(),
      money(plan.amountCents / 100) +
        " por " +
        period +
        " no cartão, com renovação automática pelo mesmo valor até o cancelamento.",
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Abrir checkout",
          onPress: () =>
            void paymentAction(async () => {
              const { url } = await repository.startAdvertiserCheckout(
                businessId,
                plan,
              );
              await openExternal(url);
            }),
        },
      ],
    );
  }

  function confirmCancellation() {
    Alert.alert(
      "Cancelar contratação?",
      "O checkout é encerrado ou a renovação é cancelada. Um período já pago continua válido até o fim.",
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Confirmar cancelamento",
          style: "destructive",
          onPress: () =>
            void paymentAction(() =>
              repository.cancelAdvertiserBilling(businessId),
            ),
        },
      ],
    );
  }
  async function refreshPayment() {
    if (!billing?.canCancel) {
      await data.reload();
      return;
    }
    await paymentAction(async () => {
      try {
        await repository.refreshAdvertiserBilling(businessId);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    });
  }
  return (
    <Page title="Assinatura">
      <Text style={s.title}>
        {businessId ? "Sua participação no guia" : "Assinatura do anunciante"}
      </Text>
      {!businessId && (
        <Text style={s.muted}>
          Assim que o pagamento for confirmado, você poderá cadastrar seu
          estabelecimento.
        </Text>
      )}
      <RemoteStatus resource={data} />
      {!!actionError && <Notice tone="red">{actionError}</Notice>}
      {subscription && (
        <View style={s.card}>
          <Badge text={subscription.status} />
          <Text style={s.heading}>
            {subscription.plan || "Nenhum plano contratado"}
          </Text>
          {subscription.amount !== null && (
            <Text style={s.title}>{money(subscription.amount)}</Text>
          )}
          {subscription.dueDate && (
            <Text style={s.muted}>
              Vencimento: {displayDate(subscription.dueDate)}
            </Text>
          )}
        </View>
      )}
      {needsTerms &&
        (registrationPlan ||
          (directCheckout &&
            (billing?.canCheckout || billing?.checkoutUrl))) && (
          <AdvertiserTermsCard />
        )}
      {registrationPlan && (
        <Button
          title="Cadastrar estabelecimento"
          icon="arrow-right"
          disabled={pending || needsTerms}
          onPress={() => onRegister(registrationPlan)}
        />
      )}
      {directCheckout && billing?.canCheckout && (
        <View style={s.card}>
          <Section title="Planos de anúncio" />
          <Text style={s.muted}>
            Assinatura recorrente no cartão de crédito pelo Asaas.
          </Text>
          {plans?.map((plan) => (
            <Button
              key={plan.id}
              title={
                plan.label +
                " · " +
                money(plan.amountCents / 100) +
                (plan.id === "monthly" ? " / mês" : " / ano")
              }
              icon="credit-card"
              disabled={pending || needsTerms}
              onPress={() => confirmPlan(plan)}
            />
          ))}
        </View>
      )}
      {directCheckout && billing?.checkoutUrl && (
        <Button
          title="Continuar pagamento no Asaas"
          icon="external-link"
          disabled={pending || needsTerms}
          onPress={() => {
            if (billing.checkoutUrl) void openExternal(billing.checkoutUrl);
          }}
        />
      )}
      {!businessId &&
        data.value &&
        !registrationPlan &&
        (!billing ||
          (!billing.canCancel &&
            (!billing.canCheckout || !directCheckout))) && (
          <Notice tone="amber">
            A contratação de assinaturas está indisponível nesta versão do app
            ou do servidor.
          </Notice>
        )}
      {billing?.canCancel && (
        <Button
          title="Cancelar contratação ou renovação"
          secondary
          disabled={pending}
          onPress={confirmCancellation}
        />
      )}
      {billing && (
        <Button
          title="Atualizar assinatura"
          icon="refresh-cw"
          secondary
          disabled={pending || data.loading}
          onPress={() => void refreshPayment()}
        />
      )}
      {businessId && (
        <Row
          title="Assinatura de outro estabelecimento"
          icon="credit-card"
          onPress={() =>
            nav.push("Subscription", { accountSubscription: true })
          }
        />
      )}
      <Notice>
        Os pagamentos de produtos e reservas são combinados diretamente com o
        estabelecimento.
      </Notice>
    </Page>
  );
}
