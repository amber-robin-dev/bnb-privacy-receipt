import assert from "node:assert";
import { isEvmAddress, isTxHash, truncateAddress, amountBand, exposureScore, exposureLabel, buildReceipt, receiptText } from "../src/logic.js";

assert.equal(isEvmAddress("0x000000000000000000000000000000000000dEaD"), true);
assert.equal(isEvmAddress("0x123"), false);
assert.equal(isTxHash("0x" + "a".repeat(64)), true);
assert.equal(isTxHash("0x" + "a".repeat(40)), false);
assert.equal(truncateAddress("0x1111111111111111111111111111111111111111"), "0x1111…1111");
assert.equal(amountBand(0), "0");
assert.equal(amountBand(0.5), "< 1");
assert.equal(amountBand(250), "100–1,000");
assert.equal(amountBand(123456), "> 100,000");
assert.equal(amountBand("x"), "amount hidden");
// hand-checked score: 40 base +10(>0)+10(>=10)+10(>=100) +5(>=0.1)+5(>=1) = 80
assert.equal(exposureScore({ txCount: 250, balanceBnb: 3.2 }), 80);
assert.equal(exposureScore({ txCount: 0, balanceBnb: 0 }), 40);
assert.equal(exposureScore({ txCount: 5000, balanceBnb: 500, isContract: true }), 55);
assert.equal(exposureLabel(80), "Exposed");
const r = buildReceipt({ fromLabel: "0x1111…1111", amount: 250, token: "USDT", dateISO: "2027-01-10T00:00:00Z", note: "design" });
assert.equal(r.amountBand, "100–1,000");
assert.ok(!receiptText(r).includes("250"), "exact amount must not appear");
console.log("test-logic: all assertions passed");
