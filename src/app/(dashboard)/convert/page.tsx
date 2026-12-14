"use client";
import { useState, useEffect, useCallback } from "react";
import { ArrowUpDown, RefreshCw, Loader2, AlertCircle, CheckCircle, Info } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtCoin, fmtQty } from "@/lib/utils";

interface PlatformCoin {
  id: string; symbol: string; name: string; imageUrl?: string;
  priceUsdt: number; sortOrder: number; isActive: boolean;
}
interface ConversionPair {
  id: string; fromCoin: string; toCoin: string; feePercent: number; isActive: boolean;
}

function fmt(n: number, decimals = 6) {
  const factor = Math.pow(10, decimals);
  const v = Math.floor(n * factor) / factor;
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: decimals });
}

function CoinSelect({
  coins, value, onChange, label,
}: {
  coins: PlatformCoin[];
  value: string;
  onChange: (s: string) => void;
  label: string;
}) {
  const coin = coins.find(c => c.symbol === value);
  return (
    <div>
      <label className="text-xs text-gray-500 mb-1.5 block">{label}</label>
      <div className="relative">
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          className="ex-input w-full text-sm appearance-none"
          style={{ paddingLeft: coin?.imageUrl ? '2.5rem' : undefined }}>
          {coins.map(c => <option key={c.symbol} value={c.symbol}>{c.symbol} - {c.name}</option>)}
        </select>
        {coin?.imageUrl && (
          <img src={coin.imageUrl} alt={coin.symbol}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 object-contain rounded-full pointer-events-none" />
        )}
      </div>
    </div>
  );
}

export default function ConvertPage() {
  const { walletBalances, hydrate } = useStore();
  const [pairs, setPairs] = useState<ConversionPair[]>([]);
  const [coins, setCoins] = useState<PlatformCoin[]>([]);
  const [loading, setLoading] = useState(true);

  const [fromCoin, setFromCoin] = useState("");
  const [toCoin,   setToCoin]   = useState("");
  const [amount,   setAmount]   = useState("");
  const [converting, setConverting] = useState(false);
  const [result, setResult] = useState<{ toAmount: number; feeAmount: number; rate: number } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/convert");
      if (!res.ok) return;
      const d = await res.json();
      setCoins(d.coins ?? []);
      setPairs(d.pairs ?? []);

      if (!fromCoin && d.pairs?.length > 0) {
        setFromCoin(d.pairs[0].fromCoin);
        setToCoin(d.pairs[0].toCoin);
      }
    } catch { toast.error("Failed to load conversion data"); }
    finally { setLoading(false); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    hydrate();
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Recompute when from/to changes
  const availableTos = pairs.filter(p => p.fromCoin === fromCoin).map(p => p.toCoin);
  const activePair = pairs.find(p => p.fromCoin === fromCoin && p.toCoin === toCoin);

  const fromCoinObj = coins.find(c => c.symbol === fromCoin);
  const toCoinObj   = coins.find(c => c.symbol === toCoin);
  const fromBalance = (walletBalances as any)[fromCoin]?.available ?? 0;

  const numAmount = parseFloat(amount) || 0;
  const rate = fromCoinObj && toCoinObj ? fromCoinObj.priceUsdt / toCoinObj.priceUsdt : 0;
  const gross = numAmount * rate;
  const fee = activePair ? gross * (activePair.feePercent / 100) : 0;
  const preview = gross - fee;

  const handleFromChange = (sym: string) => {
    setFromCoin(sym);
    setResult(null);
    // Auto-pick first valid to
    const firstPair = pairs.find(p => p.fromCoin === sym);
    if (firstPair) setToCoin(firstPair.toCoin);
    else setToCoin("");
  };

  const handleSwap = () => {
    const pairExists = pairs.find(p => p.fromCoin === toCoin && p.toCoin === fromCoin);
    if (!pairExists) { toast.error(`${toCoin} → ${fromCoin} conversion is not available`); return; }
    setFromCoin(toCoin);
    setToCoin(fromCoin);
    setAmount("");
    setResult(null);
  };

  const handleConvert = async () => {
    if (!numAmount || numAmount <= 0) { toast.error("Enter an amount"); return; }
    if (!activePair) { toast.error("This conversion pair is not available"); return; }
    if (numAmount > fromBalance) { toast.error(`Insufficient ${fromCoin} balance`); return; }
    setConverting(true);
    setResult(null);
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromCoin, toCoin, fromAmount: numAmount }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error ?? "Conversion failed"); return; }
      setResult({ toAmount: d.toAmount, feeAmount: d.feeAmount, rate: d.rate });
      toast.success(`Converted ${numAmount} ${fromCoin} to ${fmt(d.toAmount)} ${toCoin}!`);
      setAmount("");
      await hydrate();
    } catch { toast.error("Network error"); }
    finally { setConverting(false); }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (pairs.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-600" />
        <h2 className="font-black text-xl mb-2">Conversions Unavailable</h2>
        <p className="text-gray-500 text-sm">No conversion pairs have been set up by the admin yet. Please check back later.</p>
      </div>
    );
  }

  const fromCoinsAvailable = [...new Set(pairs.map(p => p.fromCoin))];
  const fromCoinsList = coins.filter(c => fromCoinsAvailable.includes(c.symbol));
  const toCoinsForFrom = coins.filter(c => availableTos.includes(c.symbol));

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black flex items-center gap-2">
          <ArrowUpDown className="w-6 h-6 text-ex-yellow" /> Convert
        </h1>
        <p className="text-sm text-gray-500 mt-1">Swap between coins instantly</p>
      </div>

      {/* Conversion card */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5 space-y-4">

        {/* From */}
        <div className="space-y-1.5">
          <CoinSelect coins={fromCoinsList} value={fromCoin} onChange={handleFromChange} label="From" />
          <div>
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Amount</span>
              <button className="hover:text-white transition-colors"
                onClick={() => setAmount(String(fromBalance))}>
                Available: {fmt(fromBalance, 4)} {fromCoin}
              </button>
            </div>
            <input
              type="number"
              value={amount}
              onChange={e => { setAmount(e.target.value); setResult(null); }}
              className="ex-input w-full font-mono"
              placeholder="0.00"
              min="0"
              step="any"
            />
          </div>
        </div>

        {/* Swap button */}
        <div className="flex justify-center">
          <button onClick={handleSwap}
            className="w-9 h-9 rounded-full bg-ex-card2 border border-ex-border flex items-center justify-center hover:bg-white/5 transition-colors">
            <ArrowUpDown className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* To */}
        <CoinSelect coins={toCoinsForFrom} value={toCoin} onChange={v => { setToCoin(v); setResult(null); }} label="To" />

        {/* Rate preview */}
        {activePair && numAmount > 0 && (
          <div className="bg-ex-card2 rounded-xl p-3.5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Rate</span>
              <span className="font-mono font-semibold">1 {fromCoin} = {fmt(rate, 6)} {toCoin}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Gross</span>
              <span className="font-mono">{fmt(gross, 6)} {toCoin}</span>
            </div>
            {activePair.feePercent > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">Fee ({activePair.feePercent}%)</span>
                <span className="font-mono text-red-400">-{fmt(fee, 6)} {toCoin}</span>
              </div>
            )}
            <div className="flex justify-between font-bold border-t border-ex-border pt-2 mt-1">
              <span>You receive</span>
              <span className="text-ex-green font-mono">{fmt(preview, 6)} {toCoin}</span>
            </div>
          </div>
        )}

        {!activePair && fromCoin && toCoin && (
          <div className="flex items-center gap-2 text-xs text-orange-400 bg-orange-900/10 border border-orange-800/30 rounded-xl p-3">
            <Info className="w-4 h-4 shrink-0" />
            This conversion pair is not currently available.
          </div>
        )}

        {numAmount > fromBalance && numAmount > 0 && (
          <div className="flex items-center gap-2 text-xs text-red-400 bg-red-900/10 border border-red-800/30 rounded-xl p-3">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Insufficient {fromCoin} balance.
          </div>
        )}

        <button
          onClick={handleConvert}
          disabled={converting || !activePair || !numAmount || numAmount <= 0 || numAmount > fromBalance}
          className="w-full py-3 bg-ex-yellow text-black font-black rounded-xl hover:bg-ex-yellow/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
          {converting ? <><Loader2 className="w-4 h-4 animate-spin" /> Converting...</> : "Convert Now"}
        </button>
      </div>

      {/* Success result */}
      {result && (
        <div className="bg-ex-green/5 border border-ex-green/20 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="w-5 h-5 text-ex-green" />
            <span className="font-bold text-ex-green">Conversion Successful</span>
          </div>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Received</span>
              <span className="font-bold font-mono">{fmt(result.toAmount, 6)} {toCoin}</span>
            </div>
            {result.feeAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">Fee paid</span>
                <span className="font-mono text-gray-400">{fmt(result.feeAmount, 6)} {toCoin}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-500">Rate used</span>
              <span className="font-mono text-gray-400">1 {fromCoin} = {fmt(result.rate, 6)} {toCoin}</span>
            </div>
          </div>
        </div>
      )}

      {/* Info note */}
      <div className="flex items-start gap-2 text-xs text-gray-500 bg-ex-card border border-ex-border rounded-xl p-3">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>Conversions are instant and use the current platform price. Rates are set by the admin. The converted amount is credited to your wallet immediately.</span>
      </div>
    </div>
  );
}
