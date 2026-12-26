// Pure logic for Privacy Receipt — no DOM, no network. Unit-tested in scripts/test-logic.mjs.

export function isEvmAddress(s) {
  return /^0x[0-9a-fA-F]{40}$/.test((s || "").trim());
}
export function isTxHash(s) {
  return /^0x[0-9a-fA-F]{64}$/.test((s || "").trim());
}
export function truncateAddress(addr) {
  const a = (addr || "").trim();
  if (a.length <= 13) return a;
  return a.slice(0, 6) + "…" + a.slice(-4);
}

// Amount banding for share cards: exact amounts are fingerprintable, bands are not.
export function amountBand(amount) {
  const n = Number(amount);
  if (!isFinite(n) || n < 0) return "amount hidden";
  if (n === 0) return "0";
  if (n < 1) return "< 1";
  if (n < 10) return "1–10";
  if (n < 100) return "10–100";
  if (n < 1000) return "100–1,000";
  if (n < 10000) return "1,000–10,000";
  if (n < 100000) return "10,000–100,000";
  return "> 100,000";
}

// Exposure score 0–100 (higher = more exposed). Heuristic, documented in README:
// a public EVM address exposes balance + full history by design; activity volume
// and balance size increase linkability. This is an educational model, not a
// measurement of any specific adversary.
export function exposureScore({ txCount = 0, balanceBnb = 0, isContract = false } = {}) {
  let score = 40; // baseline: balance and history are public for any address
  if (txCount > 0) score += 10;
  if (txCount >= 10) score += 10;
  if (txCount >= 100) score += 10;
  if (txCount >= 1000) score += 10;
  if (balanceBnb >= 0.1) score += 5;
  if (balanceBnb >= 1) score += 5;
  if (balanceBnb >= 10) score += 5;
  if (balanceBnb >= 100) score += 5;
  if (isContract) score = Math.min(score, 55); // contracts are public infrastructure
  return Math.max(0, Math.min(100, score));
}
export function exposureLabel(score) {
  if (score >= 85) return "Highly exposed";
  if (score >= 65) return "Exposed";
  if (score >= 45) return "Partially exposed";
  return "Low exposure";
}

// What a public payment reveals vs what a shielded (AnomaPay) payment reveals.
// Educational summary based on Anoma docs (docs.anoma.net): shielded resources
// hide sender, receiver, token and amount inside the pool; mint/burn edges and
// timing remain observable.
export const EXPOSURE_ROWS = [
  { field: "Sender identity", publicPay: "Wallet address, linkable to full history", shieldedPay: "Hidden inside the shielded pool" },
  { field: "Receiver identity", publicPay: "Wallet address, permanently on record", shieldedPay: "Pay Address only — no wallet link" },
  { field: "Amount", publicPay: "Exact amount, forever", shieldedPay: "Hidden (encrypted resource)" },
  { field: "Token / asset", publicPay: "Visible", shieldedPay: "Hidden inside the pool" },
  { field: "Balance after payment", publicPay: "Anyone can read it", shieldedPay: "Private; only the owner can decrypt" },
  { field: "Deposit / withdrawal edges", publicPay: "—", shieldedPay: "Mint & burn are on-chain and observable" },
  { field: "Timing correlation", publicPay: "Exact timestamp", shieldedPay: "Still possible at the edges — amounts/delays help" },
];

export function buildReceipt({ fromLabel, toLabel, amount, token, dateISO, note }) {
  return {
    title: "Privacy Receipt",
    from: fromLabel || "sender (hidden)",
    to: toLabel || "receiver (hidden)",
    amountBand: amountBand(amount),
    token: token || "token hidden",
    date: (dateISO || new Date().toISOString()).slice(0, 10),
    note: note || "",
    disclosure: "Selective-disclosure receipt: amount banded, identities truncated. AI-assisted build.",
  };
}
export function receiptText(r) {
  return [r.title, `From: ${r.from}`, `To: ${r.to}`, `Amount: ${r.amountBand} ${r.token}`,
    `Date: ${r.date}`, r.note ? `Note: ${r.note}` : "", r.disclosure].filter(Boolean).join("\n");
}
