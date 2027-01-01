import { test } from "node:test";
import assert from "node:assert/strict";
import { newId } from "@/lib/workspace";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("new ids are RFC 4122 version 4 UUIDs", () => {
  const ids = Array.from({ length: 200 }, () => newId());
  for (const id of ids) assert.match(id, UUID);
  assert.equal(new Set(ids).size, ids.length);
});

test("the fallback, without crypto.randomUUID, still makes UUIDs", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  const real = globalThis.crypto;
  // A crypto with only getRandomValues, the way an older browser exposes it.
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: { getRandomValues: (bytes: Uint8Array) => real.getRandomValues(bytes) },
  });
  try {
    for (let i = 0; i < 50; i++) assert.match(newId(), UUID);
  } finally {
    if (original) Object.defineProperty(globalThis, "crypto", original);
  }
});
