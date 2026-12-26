# Privacy Receipt

**See what your payment exposes — then hide it with AnomaPay.**

Built for the **BNB Chain Privacy Hackathon**, AnomaPay track “Onchain Privacy Made Easy”
($10,000 track, deadline 2027-01-15 23:59 UTC, submit on HackQuest). AI-assisted build
(the track explicitly welcomes LLM-assisted entries).

A public on-chain payment is a permanent public record: sender, receiver, exact amount,
timestamp — and a link into both wallets' full histories. Most users don't know this until
someone shows them. Privacy Receipt shows them, in plain language, then walks them into a
private payment and gives them a receipt they can actually share.

## The three steps

1. **Exposure Checker** — paste any BNB Smart Chain address or transaction hash. Read-only
   public RPC (`bsc-dataseed.binance.org`, no API key) fetches balance / nonce / code or the
   transaction, and the page explains what a stranger learns, with an educational exposure
   score (model below) and a public-vs-shielded comparison table.
2. **Private Pay Flow** — generate an **AnomaPay Pay Address** with the real
   `@anomaorg/anoma-app-sdk` 2.0.1, entirely in the browser; validate a counterparty's Pay
   Address with the SDK's real checks (length + CRC) and decode its public keys. Then a
   step-by-step mint → shielded transfer → burn walkthrough with the exposure change at
   each step.
3. **Share Card** — selective-disclosure receipt: amount banded (exact amounts are
   fingerprintable), identities truncated, content SHA-256 hashed, downloadable PNG.
   For expenses, clients and community treasuries that need *some* record without the leak.

## What is real vs simulated (honest scope)

| Layer | Status |
|---|---|
| Exposure data | ✅ Real, live read-only BSC mainnet RPC; labeled illustrative sample only if RPC fails |
| Keyring generation (`createUserKeyring`) | ✅ Real SDK, in-browser WASM, memory-only, never transmitted/persisted |
| Pay Address encode/validate/decode | ✅ Real SDK (184 chars, 135 bytes, CRC check) |
| Receipt card + SHA-256 | ✅ Real local document (selective disclosure, **not** an on-chain proof) |
| Mint / shielded transfer / burn settlement | **Simulated walkthrough** — no funds move, no fake tx hash |

Why simulated settlement? Anoma's official docs (docs.anoma.net/build-simple-app) state that
backend, indexer and Envio endpoint access requires **Heliax-issued credentials**, and the
documented flow settles real funds via Permit2 against live chains. This demo must neither
request credentials nor move money, so the identity layer is the real SDK today and
settlement plugs in as: connect wallet → mint (Permit2 → forwarder) → shielded transfer to
the Pay Address → burn to withdraw, exactly as the docs describe. Note the published SDK
2.0.1 exports `initSdk` (docs describe a newer `initWasm` + backend clients); we code
against the package that exists.

## Exposure score model (educational heuristic)

Base 40 (balance + history are public by design) + up to 40 for activity
(nonce >0 / ≥10 / ≥100 / ≥1000) + up to 20 for balance size (≥0.1 / 1 / 10 / 100 BNB);
contracts capped at 55 (public infrastructure). It is a teaching model, not a measurement
of any specific adversary. Shielded payments still have observable mint/burn edges and
timing correlation — the comparison table says so.

## Run it

Static site, zero backend, zero API keys:

```bash
npm install        # Node >= 22
npm run build      # esbuild bundle -> assets/js/app.js
npm test           # logic tests + real-SDK keyring/Pay Address test
npm run serve      # http://localhost:8000
```

The prebuilt `assets/js/app.js` + `generated/web/wasm-bindgen/index_bg.wasm` are committed
so the site also works as-is on any static host (GitHub Pages serves `.wasm` correctly).
The bundle lives two levels deep because the SDK resolves its WASM via
`new URL("../../generated/web/wasm-bindgen/index_bg.wasm", import.meta.url)`.

## Safety

Never asks for a private key or seed phrase. Keyring exists only in tab memory.
No funds move, no gas is spent, nothing is uploaded. The only network calls are the
read-only BSC RPC queries you trigger.

## Roadmap

Passkey-derived keyring (docs-recommended, no seed to lose) → Heliax credentials →
live mint/transfer/burn on BNB Smart Chain → receipt anchored to a real shielded
transfer commitment for verifiable selective disclosure.
