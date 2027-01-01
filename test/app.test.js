const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createApp } = require("../app");

let server, db, base;

before(async () => {
  const instance = createApp(":memory:");
  db = instance.db;
  server = instance.app.listen(0, "127.0.0.1");
  await once(server, "listening");

  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  db.close();
});

function create(url, alias = "") {
  return fetch(base + "/api/links", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, alias }),
  });
}

test("dashboard loads", async () => {
  assert.equal((await fetch(base)).status, 200);
});

test("creates a random short link", async () => {
  const response = await create("https://example.com");
  assert.equal(response.status, 201);
  const link = await response.json();
  assert.ok(link.code);
});

test("custom alias and duplicate protection", async () => {
  assert.equal((await create("https://example.com", "custom")).status, 201);
  assert.equal((await create("https://example.org", "custom")).status, 409);
});

test("rejects unsafe URL schemes", async () => {
  const response = await create("javascript:alert(1)");
  assert.equal(response.status, 400);
});

test("rejects invalid aliases", async () => {
  assert.equal((await create("https://example.com", "../bad")).status, 400);
});

test("redirects and counts clicks", async () => {
  await create("https://example.com/path", "tracking");

  const response = await fetch(base + "/s/tracking", {
    redirect: "manual",
  });

  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "https://example.com/path");

  const links = await (await fetch(base + "/api/links")).json();
  assert.equal(links.find(link => link.code === "tracking").clicks, 1);
});

test("unknown link returns 404", async () => {
  assert.equal((await fetch(base + "/s/notfound")).status, 404);
});
