import assert from "node:assert/strict";
import { test } from "node:test";
import { sendContactMessage } from "../src/Components/Form/ContactForm/mailService.ts";

const message = {
  name: "Ana Prueba",
  email: "ana@example.com",
  subject: "Consulta desde el portfolio",
  message: "Me gustaría hablar de un proyecto.",
  locale: "es",
  turnstileToken: "test-token",
};

test("sends the public JSON contract and returns the accepted reference", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ status: "ACCEPTED", reference: "NXD-TEST" }, { status: 202 }),
  );

  assert.deepEqual(await sendContactMessage(message), { status: "success", reference: "NXD-TEST" });
  assert.deepEqual(fetch.mock.calls[0].arguments, [
    "https://mail-api.nxdlabs.dev/api/v1/contact",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ application: "PORTFOLIO", ...message }),
    },
  ]);
  assert.equal(fetch.mock.callCount(), 1);
});

for (const [status, expected] of [
  [400, "validation"],
  [401, "unauthorized"],
  [403, "unauthorized"],
  [409, "duplicate"],
  [413, "validation"],
  [422, "validation"],
  [429, "rateLimited"],
  [503, "unavailable"],
]) {
  test(`handles HTTP ${status} without retrying`, async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status }));
    assert.deepEqual(await sendContactMessage(message), { status: expected });
    assert.equal(fetch.mock.callCount(), 1);
  });
}

test("handles a network failure without retrying", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  assert.deepEqual(await sendContactMessage(message), { status: "networkError" });
  assert.equal(fetch.mock.callCount(), 1);
});

test("requires HTTP 202, ACCEPTED and an NXD reference for confirmation", async (t) => {
  const responses = [
    Response.json({ status: "ACCEPTED", reference: "NXD-TEST" }, { status: 200 }),
    Response.json({ status: "PENDING", reference: "NXD-TEST" }, { status: 202 }),
    Response.json({ status: "ACCEPTED" }, { status: 202 }),
    Response.json({ status: "ACCEPTED", reference: "TEST" }, { status: 202 }),
    new Response("invalid JSON", { status: 202 }),
  ];
  const fetch = t.mock.method(globalThis, "fetch", async () => responses.shift());
  for (let index = 0; index < 5; index++) {
    assert.deepEqual(await sendContactMessage(message), { status: "failure" });
  }
  assert.equal(fetch.mock.callCount(), 5);
});
