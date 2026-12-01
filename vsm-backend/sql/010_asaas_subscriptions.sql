CREATE TABLE IF NOT EXISTS vsm.asaas_contracts (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES vsm.businesses(id) ON DELETE CASCADE,
  plan_code text NOT NULL CHECK (plan_code IN ('monthly', 'annual')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  checkout_id text NOT NULL UNIQUE,
  subscription_id text UNIQUE,
  checkout_expires_at timestamptz NOT NULL,
  checkout_paid boolean NOT NULL DEFAULT false,
  closed_reason text CHECK (closed_reason IN ('Cancelada', 'Checkout expirado')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE UNIQUE INDEX IF NOT EXISTS asaas_open_contract
  ON vsm.asaas_contracts(business_id) WHERE closed_reason IS NULL;

CREATE INDEX IF NOT EXISTS asaas_contract_history
  ON vsm.asaas_contracts(business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS vsm.asaas_contract_payments (
  id text PRIMARY KEY,
  contract_id uuid NOT NULL REFERENCES vsm.asaas_contracts(id) ON DELETE CASCADE,
  due_date date NOT NULL,
  paid_until date,
  status text NOT NULL
);

CREATE INDEX IF NOT EXISTS asaas_contract_payment_history
  ON vsm.asaas_contract_payments(contract_id, due_date DESC);

CREATE TABLE IF NOT EXISTS vsm.asaas_contract_events (
  id text PRIMARY KEY,
  contract_id uuid NOT NULL REFERENCES vsm.asaas_contracts(id) ON DELETE CASCADE
);

CREATE OR REPLACE VIEW vsm.asaas_current_contracts AS
SELECT DISTINCT ON (c.business_id)
  c.id, c.business_id, c.plan_code, c.amount_cents, c.checkout_id, c.subscription_id,
  c.checkout_expires_at, c.checkout_paid, c.closed_reason, c.created_at,
  p.paid_until,
  p.last_status,
  COALESCE(p.paid_until > (now() AT TIME ZONE 'America/Sao_Paulo')::date, false) AS paid
FROM vsm.asaas_contracts c
LEFT JOIN LATERAL (
  SELECT max(paid_until) AS paid_until,
    (array_agg(status ORDER BY due_date DESC, id DESC))[1] AS last_status
  FROM vsm.asaas_contract_payments WHERE contract_id=c.id
) p ON true
WHERE c.business_id IS NOT NULL
ORDER BY c.business_id, c.created_at DESC, c.id DESC;

CREATE OR REPLACE VIEW vsm.display_subscriptions AS
SELECT business_id,
  CASE
    WHEN paid AND closed_reason IS NOT NULL THEN 'Ativa até o fim do período'
    WHEN paid THEN 'Ativa'
    WHEN closed_reason IS NOT NULL THEN closed_reason
    WHEN last_status='OVERDUE' THEN 'Vencida'
    WHEN last_status IN ('REFUNDED','REFUND_REQUESTED','REFUND_IN_PROGRESS',
      'CHARGEBACK_REQUESTED','CHARGEBACK_DISPUTE','AWAITING_CHARGEBACK_REVERSAL',
      'PARTIALLY_REFUNDED') THEN 'Pagamento em revisão ou estornado'
    WHEN paid_until IS NOT NULL THEN 'Aguardando renovação'
    WHEN checkout_paid THEN 'Confirmando pagamento'
    ELSE 'Aguardando pagamento'
  END AS status,
  CASE plan_code WHEN 'monthly' THEN 'Mensal' ELSE 'Anual' END AS plan,
  (amount_cents / 100.0)::numeric(12,2) AS amount,
  paid_until AS due_date
FROM vsm.asaas_current_contracts
UNION ALL
SELECT legacy.business_id, legacy.status, legacy.plan, legacy.amount, legacy.due_date
FROM vsm.subscriptions legacy
WHERE NOT EXISTS (
  SELECT 1 FROM vsm.asaas_contracts c WHERE c.business_id=legacy.business_id
);
