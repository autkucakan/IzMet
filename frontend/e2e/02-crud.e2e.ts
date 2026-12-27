import { confirm, expect, field, row, save, saveFails, search, selectContaining, signedIn, test } from "./helpers";
import type { Page } from "@playwright/test";

interface Entity {
  title: string; path: string; add: string; key: string; changed: string;
  fill: (page: Page) => Promise<unknown>; edit: (page: Page) => Promise<unknown>;
}

const entities: Entity[] = [
  { title: "firma", path: "/companies", add: "Firma ekle", key: "Arayüz Test Firması", changed: "Edirne",
    fill: async (p) => { await field(p, "name").fill("Arayüz Test Firması"); await field(p, "city").fill("Bursa"); },
    edit: (p) => field(p, "city").fill("Edirne") },
  { title: "firma yetkilisi", path: "/people", add: "Yetkili ekle", key: "Arayüz Yetkilisi", changed: "Müdür",
    fill: async (p) => { await field(p, "full_name").fill("Arayüz Yetkilisi"); await selectContaining(p, "company_id", "Kurgu Enerji"); },
    edit: (p) => field(p, "title").fill("Müdür") },
  { title: "kategori", path: "/categories", add: "Kategori ekle", key: "Arayüz Kategorisi", changed: "18",
    fill: async (p) => { await field(p, "name").fill("Arayüz Kategorisi"); await field(p, "calibration_interval_months").fill("9"); },
    edit: (p) => field(p, "calibration_interval_months").fill("18") },
  { title: "cihaz", path: "/devices", add: "Cihaz ekle", key: "UI-CRUD-1", changed: "Arşiv odası",
    fill: async (p) => { await field(p, "serial_no").fill("UI-CRUD-1"); await field(p, "name").fill("Arayüz cihazı"); await selectContaining(p, "category_id", "Kütle"); },
    edit: async (p) => { await field(p, "location").fill("Arşiv odası"); await field(p, "name").fill("Arşiv odası cihazı"); } },
  { title: "personel hesabı", path: "/users", add: "Hesap ekle", key: "crud@izmet.example", changed: "Yönetici",
    fill: async (p) => {
      await field(p, "full_name").fill("Arayüz Personeli"); await field(p, "email").fill("crud@izmet.example");
      await field(p, "role").selectOption("technician"); await field(p, "password").fill("Gecici-Parola-1");
    },
    edit: (p) => field(p, "role").selectOption("admin") }
];

for (const entity of entities) {
  test(`${entity.title}: ekle, ara, güncelle, sil`, async ({ page }) => {
    await signedIn(page, "yonetici");
    await page.goto(entity.path);
    await page.getByRole("button", { name: entity.add }).click();
    await entity.fill(page);
    await save(page);

    await search(page, entity.key);
    await expect(page.locator("tbody tr")).toHaveCount(1);

    await row(page, entity.key).getByRole("button", { name: "Düzenle" }).click();
    await entity.edit(page);
    await save(page);
    await expect(row(page, entity.key)).toContainText(entity.changed);

    await row(page, entity.key).getByRole("button", { name: "Sil" }).click();
    await confirm(page);
    await expect(page.getByText("Kayıt yok.")).toBeVisible();
  });
}

test("ilişkisel bütünlük: kullanılan kayıt silinemez, tekrar eden değer eklenemez", async ({ page }) => {
  await signedIn(page, "yonetici");
  for (const [path, name] of [["/companies", "Örnek Makine"], ["/categories", "Boyut ölçüm"], ["/devices", "OM-0001"], ["/users", "teknik@"]]) {
    await page.goto(path);
    await row(page, name).getByRole("button", { name: "Sil" }).click();
    await confirm(page);
    await expect(page.getByText("Başka kayıtlar bağlı olduğu için silinemez.").last()).toBeVisible();
    await expect(row(page, name)).toHaveCount(1);
  }
  await page.goto("/devices");
  await page.getByRole("button", { name: "Cihaz ekle" }).click();
  await field(page, "serial_no").fill("OM-0001");
  await field(page, "name").fill("Kopya");
  await selectContaining(page, "category_id", "Basınç");
  await saveFails(page, "Bu değerle bir kayıt zaten var.");
});

test("arama ve süzme: cihaz durumu, yetkilinin firması, genel arama, iade edilmemiş zimmetler", async ({ page }) => {
  await signedIn(page, "teknik");
  await page.goto("/devices");
  await page.getByRole("combobox", { name: "Durum" }).selectOption("out_of_service");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(row(page, "BS-0002")).toBeVisible();

  await page.goto("/people");
  await search(page, "Deneme Gıda");
  await expect(page.locator("tbody tr")).toHaveCount(2);

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("kumpas");
  await page.getByRole("option").filter({ hasText: "Dijital kumpas" }).click();
  await expect(page.getByRole("heading", { name: "Dijital kumpas 150 mm" })).toBeVisible();

  await page.goto("/assignments");
  await expect(page.locator("tbody tr")).toHaveCount(5);
  // Kutu adres çubuğuna bağlıdır; yeni değer gezinme tamamlanınca görünür.
  await page.getByLabel("Yalnız iade edilmemiş").click();
  await expect(page.getByLabel("Yalnız iade edilmemiş")).toBeChecked();
  await expect(page.locator("tbody tr")).toHaveCount(3);
});
