// Real-SDK test in Node. The SDK loads its WASM via fetch(new URL(..., import.meta.url)),
// which browsers handle natively; Node needs a file: fetch shim.
import assert from "node:assert";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const origFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  const u = String(url?.url ?? url);
  if (u.startsWith("file:")) {
    const buf = await readFile(fileURLToPath(u));
    return new Response(buf, { headers: { "content-type": "application/wasm" } });
  }
  return origFetch(url, opts);
};
const sdk = await import("@anomaorg/anoma-app-sdk");
await sdk.initSdk();
const kr = sdk.createUserKeyring();
const pa = sdk.encodePayAddress(sdk.extractUserPublicKeys(kr));
assert.equal(pa.length, 184);
assert.equal(sdk.PAY_ADDRESS_BYTE_LENGTH, 135);
assert.equal(sdk.isValidPayAddress(pa), true);
assert.equal(sdk.getPayAddressFromKeyring(kr), pa);
assert.deepEqual(Object.keys(sdk.decodePayAddress(pa)).sort(),
  ["authorityPublicKey", "discoveryPublicKey", "encryptionPublicKey", "nullifierKeyCommitment"]);
assert.equal(sdk.getPayAddressFromKeyring(sdk.fromUserKeyringJson(sdk.toUserKeyringJson(kr))), pa);
assert.equal(sdk.isValidPayAddress("hello"), false);
assert.equal(sdk.isValidPayAddress(pa.slice(0, -2) + "AA"), false);
console.log("test-sdk: real Anoma SDK keyring + Pay Address flow passed");
