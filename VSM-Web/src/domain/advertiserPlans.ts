export const advertiserPlans = {
  annual: {
    id: "annual",
    label: "Anual",
    interval: "ano",
    months: 12,
    regularCents: 105000,
    launchCents: 70000,
  },
  monthly: {
    id: "monthly",
    label: "Mensal",
    interval: "mês",
    months: 1,
    regularCents: 12000,
    launchCents: 8000,
  },
} as const;

export const advertiserHighlights = [
  {
    id: "home",
    label: "Página inicial",
    monthlyCents: 6000,
    weeklyCents: 2000,
  },
  {
    id: "category",
    label: "Página da categoria",
    monthlyCents: 4000,
    weeklyCents: 1500,
  },
] as const;

export type AdvertiserPlanId = keyof typeof advertiserPlans;
export type AdvertiserHighlightId = (typeof advertiserHighlights)[number]["id"];
export type HighlightPeriod = "monthly" | "weekly";
export type AdvertiserPlanSelection = {
  planId: AdvertiserPlanId;
  highlights: AdvertiserHighlightId[];
  highlightPeriods?: Partial<Record<AdvertiserHighlightId, HighlightPeriod>>;
};

export function quoteAdvertiserPlan(selection: AdvertiserPlanSelection) {
  const plan = advertiserPlans[selection.planId];
  const highlights = advertiserHighlights
    .filter(({ id }) => selection.highlights.includes(id))
    .map((highlight) => {
      const weekly = selection.highlightPeriods?.[highlight.id] === "weekly";
      return {
        ...highlight,
        interval: weekly ? "semana" : "mês",
        cents: weekly ? highlight.weeklyCents : highlight.monthlyCents,
      };
    });
  const includesWeekly = highlights.some(
    ({ interval }) => interval === "semana",
  );
  const highlightCents = highlights.reduce(
    (sum, highlight) => sum + highlight.cents,
    0,
  );
  return {
    plan,
    highlights,
    includesWeekly,
    totalCents:
      plan.launchCents + highlightCents * (includesWeekly ? 1 : plan.months),
  };
}
