import { expect, row, signedIn, test } from "./helpers";

test("teknik personel yönetici eylemlerini görmez ve sunucu reddeder", async ({ page }) => {
  await signedIn(page, "teknik");
  await expect(page.getByRole("link", { name: "Personel" })).toHaveCount(0);
  await page.goto("/users");
  await expect(page.getByRole("alert")).toContainText("Bu işlem için yetkiniz yok.");

  for (const path of ["/companies", "/people", "/devices", "/calibrations", "/categories"]) {
    await page.goto(path);
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await expect(page.locator("tbody").getByRole("button", { name: "Sil" })).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Kategori ekle" })).toHaveCount(0);
  await expect(page.locator("tbody").getByRole("button", { name: "Düzenle" })).toHaveCount(0);

  await page.goto("/devices?q=OM-0001");
  await page.getByRole("link", { name: "OM-0001" }).click();
  await expect(page.getByRole("button", { name: "Düzenle" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hizmet dışı bırak" })).toHaveCount(0);

  await page.goto("/service-orders");
  await row(page, "Açma düğmesi").getByRole("link", { name: /^#/ }).click();
  await expect(page.locator("ol li").first()).toBeVisible();
  await expect(page.locator("ol").getByRole("button", { name: "Sil" })).toHaveCount(0);

  // Arayüz atlansa da API reddeder.
  const status = await page.evaluate(async () => (await fetch("/api/companies/1", {
    method: "DELETE", headers: { Authorization: `Bearer ${localStorage.getItem("izmet_access_token")}` }
  })).status);
  expect(status).toBe(403);
});

test("yönetici aynı eylemleri görür", async ({ page }) => {
  await signedIn(page, "yonetici");
  await expect(page.getByRole("link", { name: "Personel" })).toBeVisible();
  await page.goto("/categories");
  await expect(page.getByRole("button", { name: "Kategori ekle" })).toBeVisible();
  await expect(row(page, "Akış").getByRole("button", { name: "Sil" })).toBeVisible();
  await page.goto("/devices?q=OM-0001");
  await page.getByRole("link", { name: "OM-0001" }).click();
  await expect(page.getByRole("button", { name: "Hizmet dışı bırak" })).toBeVisible();
});
