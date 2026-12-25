import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("maps a selected web asset folder to runtime paths without uploading it", async () => {
  vi.stubEnv("VITE_ASSET_URLS", "{}");
  const { assetUrl, registerLocalGameAssets } = await import("./asset-url");
  const file = new File(["nav"], "dust2-nav.json");
  const icon = new File(["icon"], "team-ct.png");
  const result = registerLocalGameAssets([
    { path: "folder-name-can-vary/packages/assets/public/models/maps/dust2-nav.json", file },
    { path: "folder-name-can-vary/packages/assets/public/icons/team-ct.png", file: icon },
    { path: "folder-name-can-vary/packages/assets/public/not-an-asset.txt", file },
  ]);

  expect(result).toEqual({ ok: true, count: 2 });
  expect(assetUrl("/models/maps/dust2-nav.json")).toMatch(/^blob:/);
  expect(assetUrl("/icons/team-ct.png")).toMatch(/^blob:/);
});

it("rejects folders without the web runtime marker", async () => {
  vi.stubEnv("VITE_ASSET_URLS", "{}");
  const { registerLocalGameAssets } = await import("./asset-url");
  const file = new File(["archive"], "pak01_dir.vpk");

  expect(
    registerLocalGameAssets([{ path: "folder-name-can-vary/game/csgo/pak01_dir.vpk", file }]),
  ).toEqual({
    ok: false,
  });
});
