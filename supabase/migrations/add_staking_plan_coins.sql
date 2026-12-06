-- Migration: Add stake_coin and earn_coin to staking_plans
-- Run this in your Supabase SQL Editor

ALTER TABLE staking_plans
  ADD COLUMN IF NOT EXISTS stake_coin TEXT NOT NULL DEFAULT 'USDT',
  ADD COLUMN IF NOT EXISTS earn_coin  TEXT NOT NULL DEFAULT 'USDT';
