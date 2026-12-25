import { createServer } from "node:http";
import { afterEach, expect, it, vi } from "vitest";
import { AI_PLAYER_LIMIT, playerPolicy } from "./policy";
import { createTestApp, resetDb, signUp } from "./test/helpers";

afterEach(() => vi.unstubAllEnvs());

it("limits users and administrators and frees only the overlord", async () => {
  let role = "user";
  const limits = Object.fromEntries(["storageBytes", "items", "configs", "lobbies", "groups", "projects", "publications"].map((key) => [key, null]));
  const broker = createServer((_req, res) => res.setHeader("content-type", "application/json").end(JSON.stringify({
    subject: "subject", login: "someone", service: "asobiba", role, limits, permissions: { heavy: false, html: false },
  })));
  await new Promise<void>((resolve) => broker.listen(0, "127.0.0.1", resolve));
  const t = await createTestApp();
  try {
    await resetDb(t.db);
    const local = (await signUp(t, "local")).user;
    const boss = (await signUp(t, "boss", "admin")).user;
    expect((await playerPolicy(t.db, local.id)).maxAiPlayers).toBe(AI_PLAYER_LIMIT);
    expect((await playerPolicy(t.db, boss.id)).maxAiPlayers).toBeNull();
    await t.db.user.update({ where: { id: boss.id }, data: { kanameSubject: "subject", kanameIssuer: "http://localhost" } });
    const { port } = broker.address() as { port: number };
    for (const [key, value] of Object.entries({ ENABLED: "1", URL: `http://127.0.0.1:${port}`, OIDC_ISSUER: "http://localhost", SERVICE_TOKEN: "service-token", OWNER_SUBJECT: "subject" }))
      vi.stubEnv(`KANAME_${key}`, value);
    for (const [name, limit] of [["user", 5], ["admin", 5], ["overlord", null]] as const) {
      role = name;
      expect((await playerPolicy(t.db, boss.id)).maxAiPlayers).toBe(limit);
    }
  } finally {
    await t.close();
    broker.close();
  }
});
