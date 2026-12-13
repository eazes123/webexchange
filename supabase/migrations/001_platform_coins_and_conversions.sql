-- ══════════════════════════════════════════════════════════════════════════════
-- Migration: Platform Coins, Coin Conversions, Multi-coin Referral Balances
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- ══════════════════════════════════════════════════════════════════════════════

-- ── 1. Platform Coins ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS platform_coins (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol       text        NOT NULL UNIQUE,
  name         text        NOT NULL,
  image_url    text        NOT NULL DEFAULT '',
  price_usdt   numeric(20,8) NOT NULL DEFAULT 1,
  price_source text        NOT NULL DEFAULT 'manual', -- 'manual' | 'coingecko'
  coingecko_id text,
  sort_order   integer     NOT NULL DEFAULT 0,
  is_active    boolean     NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE platform_coins ENABLE ROW LEVEL SECURITY;

-- Public: anyone can read active coins
CREATE POLICY "Public read active coins"
  ON platform_coins FOR SELECT USING (is_active = true);

-- Seed initial coins (safe to re-run)
INSERT INTO platform_coins (symbol, name, image_url, price_usdt, price_source, coingecko_id, sort_order) VALUES
  ('USDT', 'Tether',             'https://assets.coingecko.com/coins/images/325/large/Tether.png',                       1.0,     'manual',    'tether',      0),
  ('BTC',  'Bitcoin',            'https://assets.coingecko.com/coins/images/1/large/bitcoin.png',                        97000.0, 'coingecko', 'bitcoin',     1),
  ('ETH',  'Ethereum',           'https://assets.coingecko.com/coins/images/279/large/ethereum.png',                     3800.0,  'coingecko', 'ethereum',    2),
  ('BNB',  'BNB',                'https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png',                 618.0,   'coingecko', 'binancecoin', 3),
  ('SOL',  'Solana',             'https://assets.coingecko.com/coins/images/4128/large/solana.png',                      224.0,   'coingecko', 'solana',      4),
  ('XRP',  'XRP',                'https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png',          0.68,    'coingecko', 'ripple',      5),
  ('GRXT', 'GROXchange Token',   '',                                                                                     0.1,     'manual',    NULL,          6)
ON CONFLICT (symbol) DO NOTHING;

-- ── 2. Coin Conversion Pairs ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coin_conversion_pairs (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  from_coin   text        NOT NULL,
  to_coin     text        NOT NULL,
  fee_percent numeric(5,2) NOT NULL DEFAULT 0,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE(from_coin, to_coin)
);

ALTER TABLE coin_conversion_pairs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read active conversion pairs"
  ON coin_conversion_pairs FOR SELECT USING (is_active = true);

-- ── 3. Multi-coin Referral Balances ──────────────────────────────────────────
-- Add JSONB columns for per-coin tracking
ALTER TABLE referral_marketers
  ADD COLUMN IF NOT EXISTS coin_balances  jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS coin_withdrawn jsonb NOT NULL DEFAULT '{}';

-- Migrate existing USDT data into the new JSONB columns
UPDATE referral_marketers
SET
  coin_balances  = jsonb_build_object('USDT', COALESCE(total_earned,    0)),
  coin_withdrawn = jsonb_build_object('USDT', COALESCE(total_withdrawn, 0))
WHERE (total_earned > 0 OR total_withdrawn > 0)
  AND coin_balances = '{}';

-- ── 4. Add coin column to referral_withdrawals ────────────────────────────────
ALTER TABLE referral_withdrawals
  ADD COLUMN IF NOT EXISTS coin text NOT NULL DEFAULT 'USDT';
