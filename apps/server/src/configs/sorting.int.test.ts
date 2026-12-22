import { sorting, type SortingRules } from "@asobiba/game-sorting";
import { presetDocument, type ConfigDocument } from "@asobiba/sdk";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { wav } from "../assets/media-fixtures";
import { createTestApp, PNG_1x1, resetDb, signUp, type TestApp, type TestUser } from "../test/helpers";

let t: TestApp, owner: TestUser, other: TestUser;
const document = () => presetDocument(sorting, sorting.presets[0]) as ConfigDocument<SortingRules>;
/** Neither names, sources nor ids of the characters may appear. */
function hidden(value: unknown) {
  const text = JSON.stringify(value);
  for (const c of document().rules.blocks[0]!.items) for (const word of [c.name, c.title, `"${c.id}"`]) expect(text).not.toContain(word);
}
beforeEach(async () => { t = await createTestApp(); await resetDb(t.db); owner = await signUp(t, "owner"); other = await signUp(t, "other"); });
afterEach(async () => { await t?.close(); });

describe("Sorting keeps the line-up a surprise", () => {
  it("hides characters in save, list, get and validate; only the author can ask for them", async () => {
    const request = (method: "GET" | "POST", url: string, config?: unknown, cookie = owner.cookie) => t.app.inject({ method, url, headers: { cookie }, ...(config ? { payload: { config } } : {}) });
    const checked = (await request("POST", "/api/configs/validate", document())).json();
    expect(checked).toMatchObject({ ok: true, secretsHidden: true, config: { rules: { blocks: [{ items: [], poolSize: 12 }] } } }); hidden(checked);
    const saved = await request("POST", "/api/configs", document());
    expect(saved.statusCode).toBe(201); hidden(saved.json());
    const { id } = saved.json().config;
    hidden((await request("GET", "/api/configs")).json()); hidden((await request("GET", `/api/configs/${id}`)).json());
    expect((await request("GET", `/api/configs/${id}?revealSecrets=true`)).json().config.document.rules.blocks[0].items).toHaveLength(12);
    expect((await request("GET", `/api/configs/${id}?revealSecrets=true`, undefined, other.cookie)).statusCode).toBe(404);
    // The hidden projection is not a draft: saving it back must not silently wipe the pool.
    expect((await request("POST", "/api/configs/validate", checked.config)).json().ok).toBe(false);
  });
  it("does not name characters in issues", async () => {
    const config = document(), people = config.rules.blocks[0]!.items;
    people[1]!.adult = false; people[2]!.name = people[3]!.name;
    const checked = await t.services.configs.validate(owner.user.id, config);
    expect(checked.ok).toBe(false); hidden(checked.issues);
  });
  it("warns about small portraits by number only and refuses sound as a portrait", async () => {
    const small = await t.services.assets.save(owner.user.id, { body: PNG_1x1, source: "upload" }), sound = await t.services.assets.save(owner.user.id, { body: wav(), source: "upload" });
    const config = document(); config.rules.blocks[0]!.items[0]!.image = { asset: small.id };
    const checked = await t.services.configs.validate(owner.user.id, config);
    expect(checked).toMatchObject({ ok: true, issues: [{ code: "small_portrait", severity: "warning" }] });
    expect(JSON.stringify(checked)).not.toContain(small.id); hidden(checked);
    config.rules.blocks[0]!.items[0]!.image = { asset: sound.id };
    expect((await t.services.configs.validate(owner.user.id, config)).issues).toContainEqual(expect.objectContaining({ code: "asset_mime" }));
  });
});
