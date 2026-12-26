import { isEvmAddress, isTxHash, truncateAddress, exposureScore, exposureLabel, EXPOSURE_ROWS, buildReceipt, receiptText } from "./logic.js";

const $ = (id) => document.getElementById(id);
const BSC_RPC = "https://bsc-dataseed.binance.org/"; // public read-only RPC, no key

async function rpc(method, params) {
  const res = await fetch(BSC_RPC, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}
const weiToBnb = (hex) => Number(BigInt(hex)) / 1e18;

// ---------- 1. Exposure Checker ----------
async function checkExposure() {
  const input = $("addr-input").value.trim();
  const out = $("exposure-out");
  out.innerHTML = "Querying BNB Smart Chain (read-only)…";
  try {
    if (isTxHash(input)) {
      const tx = await rpc("eth_getTransactionByHash", [input]);
      if (!tx) { out.innerHTML = "Transaction not found on BSC mainnet."; return; }
      const blk = tx.blockNumber ? await rpc("eth_getBlockByNumber", [tx.blockNumber, false]) : null;
      const when = blk ? new Date(Number(BigInt(blk.timestamp)) * 1000).toISOString() : "pending";
      out.innerHTML = `<h3>What this transaction reveals to anyone</h3><ul>
        <li>Sender: <code>${tx.from}</code></li><li>Receiver: <code>${tx.to || "(contract creation)"}</code></li>
        <li>Exact value: <b>${weiToBnb(tx.value)} BNB</b></li><li>Time: ${when}</li>
        <li>Both addresses can now be followed forever — balances, counterparties, habits.</li></ul>
        <p>A shielded AnomaPay transfer would hide sender, receiver and amount inside the pool (edges excepted — see table below).</p>`;
      return;
    }
    if (!isEvmAddress(input)) { out.innerHTML = "Enter a BSC address (0x + 40 hex) or a transaction hash (0x + 64 hex)."; return; }
    const [balHex, nonceHex, code] = await Promise.all([
      rpc("eth_getBalance", [input, "latest"]),
      rpc("eth_getTransactionCount", [input, "latest"]),
      rpc("eth_getCode", [input, "latest"]),
    ]);
    const balanceBnb = weiToBnb(balHex);
    const txCount = Number(BigInt(nonceHex));
    const isContract = code && code !== "0x";
    const score = exposureScore({ txCount, balanceBnb, isContract });
    out.innerHTML = `<h3>Exposure score: ${score}/100 — ${exposureLabel(score)}</h3><ul>
      <li>Balance anyone can read: <b>${balanceBnb.toFixed(6)} BNB</b></li>
      <li>Outgoing transactions (nonce): <b>${txCount}</b>${isContract ? " · this is a contract" : ""}</li>
      <li>Every counterparty, amount and timestamp in its history is public and permanent.</li>
      <li>One payment from this address links the payer to that whole history.</li></ul>
      <p>Score model is educational (see README). A Pay Address breaks the wallet link: the receiver shares public keys, not a wallet.</p>`;
  } catch (e) {
    out.innerHTML = `Live RPC query failed (${e.message}). No data was faked — try again, or use the sample below.
      <br><button id="sample-btn">Load labeled sample (illustrative numbers)</button>`;
    $("sample-btn").onclick = () => {
      const score = exposureScore({ txCount: 250, balanceBnb: 3.2 });
      out.innerHTML = `<h3>Sample (illustrative, not live data): ${score}/100 — ${exposureLabel(score)}</h3>
        <p>An address with 250 transactions and 3.2 BNB exposes its balance, counterparties and timing to anyone with a block explorer.</p>`;
    };
  }
}

// ---------- 2. Private Pay Flow (real Anoma SDK identity layer) ----------
let sdk = null, keyring = null, myPayAddress = "";
async function initAnoma() {
  const status = $("sdk-status");
  try {
    sdk = await import("@anomaorg/anoma-app-sdk");
    await sdk.initSdk();
    status.textContent = "Anoma SDK: WASM ready ✓ (@anomaorg/anoma-app-sdk 2.0.1, runs locally in your browser)";
    $("gen-btn").disabled = false;
  } catch (e) {
    status.textContent = "Anoma SDK failed to load: " + e.message;
  }
}
function generateIdentity() {
  keyring = sdk.createUserKeyring(); // local only; never transmitted, never persisted by this page
  myPayAddress = sdk.encodePayAddress(sdk.extractUserPublicKeys(keyring));
  $("my-payaddr").textContent = myPayAddress;
  $("identity-out").innerHTML = `Pay Address generated locally (${myPayAddress.length} chars, ${sdk.PAY_ADDRESS_BYTE_LENGTH} bytes).
    Share this instead of a wallet address. <b>This demo keeps the keyring in memory only</b> — closing the tab destroys it.
    A production app derives it from a passkey (per Anoma docs) so there is no seed phrase to lose.`;
}
function validateCounterparty() {
  const v = $("counterparty-input").value.trim();
  const out = $("validate-out");
  if (!sdk) { out.textContent = "SDK still loading…"; return; }
  if (!sdk.isValidPayAddress(v)) {
    out.innerHTML = "❌ Not a valid Pay Address (real SDK check: length + CRC). Payment blocked — this is the typo/scam guard.";
    return;
  }
  const keys = sdk.decodePayAddress(v);
  out.innerHTML = `✅ Valid Pay Address. Decoded public keys: ${Object.keys(keys).join(", ")}.
    A shielded transfer encrypts the resource to these keys; the receiver's wallet never appears.`;
}

// ---------- 3. Share Card ----------
async function makeReceipt() {
  const r = buildReceipt({
    fromLabel: $("rc-from").value.trim() ? truncateAddress($("rc-from").value.trim()) : "sender (hidden)",
    toLabel: myPayAddress ? "Pay Address " + myPayAddress.slice(0, 8) + "…" : "receiver (hidden)",
    amount: $("rc-amount").value, token: $("rc-token").value.trim() || "USDT",
    note: $("rc-note").value.trim(),
  });
  const text = receiptText(r);
  const hashBuf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const hash = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const c = $("receipt-canvas"), ctx = c.getContext("2d");
  ctx.fillStyle = "#0b0e13"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "#f0b90b"; ctx.lineWidth = 4; ctx.strokeRect(12, 12, c.width - 24, c.height - 24);
  ctx.fillStyle = "#f0b90b"; ctx.font = "bold 40px sans-serif"; ctx.fillText("🧾 Privacy Receipt", 44, 76);
  ctx.fillStyle = "#eaecef"; ctx.font = "26px sans-serif";
  const lines = [`From: ${r.from}`, `To: ${r.to}`, `Amount: ${r.amountBand} ${r.token}`, `Date: ${r.date}`,
    r.note ? `Note: ${r.note}` : "", "", "Amount banded · identities truncated", "Selective disclosure, not a proof of payment",
    `SHA-256: ${hash.slice(0, 32)}…`].filter(Boolean);
  lines.forEach((l, i) => ctx.fillText(l, 44, 140 + i * 42));
  $("receipt-hash").textContent = "Receipt content SHA-256: " + hash;
  const a = $("receipt-download");
  a.href = c.toDataURL("image/png"); a.download = "privacy-receipt.png"; a.style.display = "inline-block";
}

// ---------- wire up ----------
$("check-btn").onclick = checkExposure;
$("sample-addr-btn").onclick = () => { $("addr-input").value = "0x000000000000000000000000000000000000dEaD"; checkExposure(); };
$("gen-btn").onclick = generateIdentity;
$("validate-btn").onclick = validateCounterparty;
$("receipt-btn").onclick = makeReceipt;
$("exposure-table").innerHTML = "<tr><th>Field</th><th>Public payment</th><th>Shielded (AnomaPay)</th></tr>" +
  EXPOSURE_ROWS.map((r) => `<tr><td>${r.field}</td><td>${r.publicPay}</td><td>${r.shieldedPay}</td></tr>`).join("");
initAnoma();
