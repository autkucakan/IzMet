import { expect, signedIn, test } from "./helpers";

// Demo verisi henüz değişmemişken çalışır; yalnız E2E_SCREENSHOTS=1 ile görüntü yazar.
test("ekranlar demo verisiyle açılır", async ({ page }) => {
  const shot = async (name: string) => {
    await page.waitForLoadState("networkidle");
    if (!process.env.E2E_SCREENSHOTS) return;
    // fullPage çekimde sabit kenar çubuğu ortada kalır; bunun yerine pencere sayfa boyuna uzatılır.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 1366, height: Math.max(900, height) });
    await page.screenshot({ path: `../docs/ekranlar/${name}.png`, animations: "disabled" });
    await page.setViewportSize({ width: 1366, height: 900 });
  };
  await page.goto("/");
  await shot("01-giris");
  await signedIn(page, "yonetici");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await shot("02-genel-bakis");
  for (const [path, name] of [["/devices", "03-cihazlar"], ["/assignments", "05-zimmet"], ["/calibrations", "06-kalibrasyon"],
                              ["/service-orders", "07-servis"], ["/users", "10-personel"]]) {
    await page.goto(path);
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await shot(name);
  }
  await page.goto("/devices?q=OM-0001");
  await page.getByRole("link", { name: "OM-0001" }).click();
  await expect(page.getByRole("heading", { name: "Cihaz geçmişi" })).toBeVisible();
  await shot("04-cihaz");
  await page.goto("/database");
  const run = page.getByRole("button", { name: "Çalıştır" });
  await expect(run).toHaveCount(6);
  for (let i = 0; i < 6; i++) await run.nth(i).click();
  await expect(page.locator("table")).toHaveCount(6);
  await shot("08-veritabani");
  await page.getByRole("button", { name: "Parola değiştir" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "../docs/ekranlar/09-parola.png", animations: "disabled" });
});
