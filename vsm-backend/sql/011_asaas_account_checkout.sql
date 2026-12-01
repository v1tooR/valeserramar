ALTER TABLE vsm.asaas_contracts
  ALTER COLUMN business_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS account_id uuid REFERENCES vsm.accounts(id) ON DELETE CASCADE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM pg_constraint WHERE conrelid='vsm.asaas_contracts'::regclass
      AND conname='asaas_contract_scope'
  ) THEN
    ALTER TABLE vsm.asaas_contracts ADD CONSTRAINT asaas_contract_scope
      CHECK ((business_id IS NULL) <> (account_id IS NULL));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS asaas_open_account_contract
  ON vsm.asaas_contracts(account_id) WHERE closed_reason IS NULL AND business_id IS NULL;

CREATE INDEX IF NOT EXISTS asaas_account_contract_history
  ON vsm.asaas_contracts(account_id, created_at DESC) WHERE business_id IS NULL;

CREATE OR REPLACE VIEW vsm.asaas_contract_summary AS
SELECT due.*,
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
  (amount_cents / 100.0)::numeric(12,2) AS amount
FROM (
  SELECT c.*, p.paid_until, p.last_status,
    COALESCE(p.paid_until > (now() AT TIME ZONE 'America/Sao_Paulo')::date, false) AS paid
  FROM vsm.asaas_contracts c
  LEFT JOIN LATERAL (
    SELECT max(paid_until) AS paid_until,
      (array_agg(status ORDER BY due_date DESC, id DESC))[1] AS last_status
    FROM vsm.asaas_contract_payments WHERE contract_id=c.id
  ) p ON true
) due;

CREATE OR REPLACE VIEW vsm.asaas_account_contracts AS
SELECT DISTINCT ON (account_id) *
FROM vsm.asaas_contract_summary
WHERE business_id IS NULL
ORDER BY account_id, created_at DESC, id DESC;

CREATE OR REPLACE VIEW vsm.asaas_current_contracts AS
SELECT DISTINCT ON (business_id)
  id, business_id, plan_code, amount_cents, checkout_id, subscription_id,
  checkout_expires_at, checkout_paid, closed_reason, created_at, paid_until, last_status, paid
FROM vsm.asaas_contract_summary
WHERE business_id IS NOT NULL
ORDER BY business_id, created_at DESC, id DESC;

CREATE OR REPLACE VIEW vsm.display_subscriptions AS
SELECT * FROM (
  SELECT DISTINCT ON (business_id) business_id, status, plan, amount, paid_until AS due_date
  FROM vsm.asaas_contract_summary WHERE business_id IS NOT NULL
  ORDER BY business_id, created_at DESC, id DESC
) current_contract
UNION ALL
SELECT legacy.business_id, legacy.status, legacy.plan, legacy.amount, legacy.due_date
FROM vsm.subscriptions legacy
WHERE NOT EXISTS (
  SELECT 1 FROM vsm.asaas_contracts c WHERE c.business_id=legacy.business_id
);
