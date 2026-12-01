import { expect, it, jest } from "@jest/globals";
import React from "react";
import { Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Button, Chip, Toggle } from "../src/components/ui";
import {
  quoteAdvertiserPlan,
  type AdvertiserHighlightId,
  type AdvertiserPlanId,
} from "../src/domain/advertiserPlans";
import type { Business } from "../src/domain/models";
import type { ScreenProps } from "../src/navigation";
import {
  AdvertiserPlansScreen,
  BusinessPlanReviewScreen,
} from "../src/screens/AdvertiserPlans";
import { SubscriptionScreen } from "../src/screens/Advertiser";

const mockNavigate = jest.fn();
const mockReset = jest.fn();
const mockSaveDraft = jest.fn<(business: Business) => void>();
const mockReadBilling = jest.fn<() => Promise<unknown>>();
const mockRefreshBilling = jest.fn<() => Promise<void>>();
let mockAuthenticated = false;
jest.mock("../src/navigation", () => ({
  useNav: () => ({
    navigate: mockNavigate,
    reset: mockReset,
    isFocused: () => true,
    getState: () => ({
      routes: [
        { name: "Dashboard" },
        { name: "BusinessWelcome" },
        { name: "BusinessPlanReview" },
      ],
    }),
  }),
}));
jest.mock("../src/store", () => ({
  useStore: () => ({
    state: {
      authenticated: mockAuthenticated,
      profile: mockAuthenticated ? { phone: "12999999999" } : null,
      businesses: [],
    },
    saveDraft: mockSaveDraft,
  }),
  uid: () => "plano-teste",
}));
jest.mock("../src/api/repository", () => ({
  repository: {
    advertiserBilling: () => mockReadBilling(),
    refreshAdvertiserBilling: () => mockRefreshBilling(),
  },
}));
jest.mock("../src/components/ui", () => ({
  Page: ({
    children,
    footer,
  }: React.PropsWithChildren<{ footer?: React.ReactNode }>) => [
    children,
    footer,
  ],
  Notice: ({ children }: React.PropsWithChildren) => children,
  Button: () => null,
  Toggle: () => null,
  Chip: () => null,
  Icon: () => null,
  Row: () => null,
  Badge: () => null,
  Section: () => null,
}));

const cases: [AdvertiserPlanId, AdvertiserHighlightId[], number][] = [
  ["annual", [], 70000],
  ["annual", ["home"], 142000],
  ["annual", ["category"], 118000],
  ["annual", ["home", "category"], 190000],
  ["monthly", [], 8000],
  ["monthly", ["home"], 14000],
  ["monthly", ["category"], 12000],
  ["monthly", ["home", "category"], 18000],
];

it("soma o primeiro período quando a seleção mistura destaques semanais e mensais", () => {
  const mixed = quoteAdvertiserPlan({
    planId: "annual",
    highlights: ["home", "category"],
    highlightPeriods: { home: "weekly" },
  });
  expect(mixed.highlights).toMatchObject([
    { id: "home", cents: 2000, interval: "semana" },
    { id: "category", cents: 4000, interval: "mês" },
  ]);
  expect(mixed.totalCents).toBe(76000);
});

it("só abre o cadastro quando a confirmação chega na assinatura da conta", async () => {
  jest.clearAllMocks();
  mockAuthenticated = true;
  const pending = {
    canCheckout: false,
    canCancel: true,
    canRegister: false,
    checkoutUrl: null,
    plans: [],
    subscription: { planId: "annual", plan: "Anual", status: "Aguardando pagamento", amount: 700, dueDate: null },
  };
  mockReadBilling.mockResolvedValueOnce(pending).mockResolvedValueOnce({
    ...pending,
    canRegister: true,
    subscription: { ...pending.subscription, status: "Ativa", dueDate: "2027-12-01" },
  });
  mockRefreshBilling.mockResolvedValue(undefined);
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(React.createElement(SubscriptionScreen, {
      route: { name: "Subscription", key: "checkout", params: { accountSubscription: true } },
    } as ScreenProps));
  });
  const button = (title: string) => tree.root.findAllByType(Button).find(({ props }) => props.title === title);
  try {
    expect(button("Cadastrar estabelecimento")).toBeUndefined();
    expect(mockSaveDraft).not.toHaveBeenCalled();
    await act(async () => { button("Atualizar assinatura")!.props.onPress(); });
    expect(mockRefreshBilling).toHaveBeenCalledTimes(1);
    await act(async () => button("Cadastrar estabelecimento")!.props.onPress());
    expect(mockSaveDraft).toHaveBeenCalledWith(expect.objectContaining({
      draftPlan: { planId: "annual", highlights: [] },
      phone: "12999999999",
    }));
    expect(mockReset).toHaveBeenCalledWith(expect.objectContaining({
      routes: expect.arrayContaining([expect.objectContaining({ name: "BusinessWizard" })]),
    }));
  } finally {
    await act(async () => tree.unmount());
  }
});

it.each(cases)(
  "calcula o plano %s com destaques %j em %i centavos",
  (planId, highlights, expected) => {
    expect(quoteAdvertiserPlan({ planId, highlights }).totalCents).toBe(
      expected,
    );
  },
);

it.each([false, true])("abre plano e destaques e encaminha ao assinar (autenticado: %s)", async (authenticated) => {
  jest.clearAllMocks();
  mockAuthenticated = authenticated;
  let plans!: ReactTestRenderer;
  let review!: ReactTestRenderer;
  try {
    await act(async () => {
      plans = create(React.createElement(AdvertiserPlansScreen));
    });
    const annual = plans.root
      .findAllByType(Button)
      .find((button) => button.props.title === "Ver plano anual")!;
    await act(async () => {
      annual.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("BusinessPlanReview", {
      advertiserPlanId: "annual",
    });
    expect(mockSaveDraft).not.toHaveBeenCalled();

    const props = {
      route: {
        key: "plan",
        name: "BusinessPlanReview",
        params: { advertiserPlanId: "annual" },
      },
    } as ScreenProps;
    await act(async () => {
      review = create(React.createElement(BusinessPlanReviewScreen, props));
    });
    for (const toggle of review.root.findAllByType(Toggle)) {
      await act(async () => {
        toggle.props.onChange(true);
      });
    }
    expect(
      review.root
        .findAllByType(Text)
        .some((label) => String(label.props.children).includes("1.900,00")),
    ).toBe(true);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockSaveDraft).not.toHaveBeenCalled();
    const week = review.root.findAllByType(Chip).find(({ props }) => props.title.startsWith("Semana"));
    expect(week?.props.title).toContain("20,00");
    await act(async () => week?.props.onPress());
    expect(week?.props.selected).toBe(true);
    const selection = {
      planId: "annual",
      highlights: ["home", "category"],
      highlightPeriods: { home: "weekly" },
    };
    const subscribe = review.root.findByType(Button);
    expect(subscribe.props.title).toBe("Assinar plano anual");
    await act(async () => {
      subscribe.props.onPress();
    });
    if (!authenticated) {
      expect(mockNavigate).toHaveBeenLastCalledWith("Auth", {
        advertiserPlanSelection: selection,
      });
      expect(mockSaveDraft).not.toHaveBeenCalled();
      expect(mockReset).not.toHaveBeenCalled();
      return;
    }
    expect(mockSaveDraft).not.toHaveBeenCalled();
    expect(mockReset).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenLastCalledWith("Subscription", {
      accountSubscription: true,
      advertiserPlanSelection: selection,
    });
  } finally {
    await act(async () => {
      plans?.unmount();
      review?.unmount();
    });
  }
});
