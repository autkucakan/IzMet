import { confirm, expect, field, row, save, saveFails, selectContaining, signedIn, test } from "./helpers";
import type { Page } from "@playwright/test";

const SERIAL = "UI-OPS-1";
const facts = (page: Page) => page.locator("dl");
const history = (page: Page) => page.locator("table").last();

async function openDevice(page: Page) {
  await page.goto(`/devices?q=${SERIAL}`);
  await page.getByRole("link", { name: SERIAL }).click();
  await expect(page.getByRole("heading", { name: "İş akışı cihazı" })).toBeVisible();
}

test.describe.serial("iş akışı: procedure ve trigger'lar arayüzden", () => {
  test("device_log: yeni cihaz geçmişe yazılır", async ({ page }) => {
    await signedIn(page, "teknik");
    await page.goto("/devices");
    await page.getByRole("button", { name: "Cihaz ekle" }).click();
    await field(page, "serial_no").fill(SERIAL);
    await field(page, "name").fill("İş akışı cihazı");
    await selectContaining(page, "category_id", "Basınç");
    await save(page);
    await openDevice(page);
    await expect(history(page)).toContainText("Cihaz kaydedildi");
    await expect(history(page)).toContainText("Tuna Teknik");
  });

  test("sp_assign_device + assignment_apply: cihaz zimmetli olur", async ({ page }) => {
    await signedIn(page, "teknik");
    await openDevice(page);
    await page.getByRole("button", { name: "Zimmetle / teslim et" }).click();
    await field(page, "holder").selectOption("person");
    await selectContaining(page, "person_id", "Ali Örnek");
    await save(page);
    await expect(facts(page)).toContainText("Zimmetli");
    await expect(history(page)).toContainText("Zimmetlendi");
    await expect(history(page)).toContainText("Kullanılabilir → Zimmetli");
  });

  test("assignment_guard: zimmetli cihaz ikinci kez teslim edilemez", async ({ page }) => {
    await signedIn(page, "teknik");
    await page.goto("/assignments");
    await page.getByRole("button", { name: "Zimmetle / teslim et" }).click();
    await selectContaining(page, "device_id", SERIAL);
    await selectContaining(page, "user_id", "Selin Servis");
    await saveFails(page, "Cihaz kullanılabilir durumda değil.");
  });

  test("service_order_guard: zimmetli cihaza iş emri açılamaz", async ({ page }) => {
    await signedIn(page, "teknik");
    await page.goto("/service-orders");
    await page.getByRole("button", { name: "İş emri aç" }).click();
    await selectContaining(page, "device_id", SERIAL);
    await field(page, "kind").selectOption("repair");
    await field(page, "description").fill("Deneme");
    await saveFails(page, "Cihaz zimmetli; önce iade alın.");
  });

  test("device_status_guard: zimmetli cihaz hizmet dışı bırakılamaz", async ({ page }) => {
    await signedIn(page, "yonetici");
    await openDevice(page);
    await page.getByRole("button", { name: "Hizmet dışı bırak" }).click();
    await confirm(page);
    await expect(page.getByText("Cihaz zimmetli; önce iade alın.")).toBeVisible();
    await expect(facts(page)).toContainText("Zimmetli");
  });

  test("sp_return_device: iade cihazı kullanılabilir yapar", async ({ page }) => {
    await signedIn(page, "teknik");
    await openDevice(page);
    await page.getByRole("button", { name: "İade al" }).click();
    await field(page, "note").fill("Arayüzden iade");
    await save(page);
    await expect(facts(page)).toContainText("Kullanılabilir");
    await expect(history(page)).toContainText("Arayüzden iade");
  });

  test("sp_record_calibration + calibration_apply: başarısız sonuç kullanım dışı bırakır, kaydın silinmesi geri alır", async ({ page }) => {
    await signedIn(page, "yonetici");
    await openDevice(page);
    await page.getByRole("button", { name: "Kalibrasyon kaydet" }).click();
    await field(page, "result").selectOption("fail");
    await field(page, "certificate_no").fill("UI-SERTIFIKA-1");
    await save(page);
    await expect(facts(page)).toContainText("Kullanım dışı");
    await expect(history(page)).toContainText("UI-SERTIFIKA-1 (Uygun değil)");

    await row(page, "UI-SERTIFIKA-1").first().getByRole("button", { name: "Sil" }).click();
    await confirm(page);
    await expect(facts(page)).toContainText("Kullanılabilir");
  });

  test("iş emri: aç, güncelle, not ekle ve sil, sp_close_service_order ile kapat", async ({ page }) => {
    await signedIn(page, "yonetici");
    await openDevice(page);
    await page.getByRole("button", { name: "İş emri aç" }).click();
    await field(page, "kind").selectOption("maintenance");
    await field(page, "description").fill("Arayüz bakımı");
    await save(page);
    await expect(facts(page)).toContainText("Serviste");
    await expect(history(page)).toContainText("İş emri açıldı");

    await row(page, "Arayüz bakımı").getByRole("link").click();
    await page.getByRole("button", { name: "Düzenle" }).click();
    await field(page, "status").selectOption("in_progress");
    await field(page, "description").fill("Arayüz bakımı (güncellendi)");
    await save(page);
    await expect(facts(page)).toContainText("İşlemde");

    for (const note of ["Birinci not", "İkinci not"]) {
      await page.fill("#note", note);
      await page.getByRole("button", { name: "Ekle", exact: true }).click();
      await expect(page.locator("ol li").filter({ hasText: note })).toBeVisible();
    }
    await page.locator("ol li").filter({ hasText: "Birinci not" }).getByRole("button", { name: "Sil" }).click();
    await confirm(page);
    await expect(page.locator("ol li")).toHaveCount(1);

    await page.getByRole("button", { name: "İş emrini kapat" }).click();
    await saveFails(page, "Tamamlarken yapılan işlemi yazın.");
    await page.getByRole("button", { name: "İş emrini kapat" }).click();
    await field(page, "resolution").fill("Bakım tamamlandı");
    await save(page);
    await expect(facts(page)).toContainText("Tamamlandı");
    await openDevice(page);
    await expect(facts(page)).toContainText("Kullanılabilir");
    await expect(history(page)).toContainText("İş emri kapandı");
  });

  test("hizmet dışı bırakma ve yeniden kullanıma alma", async ({ page }) => {
    await signedIn(page, "yonetici");
    await openDevice(page);
    for (const [button, state] of [["Hizmet dışı bırak", "Hizmet dışı"], ["Yeniden kullanıma al", "Kullanılabilir"]]) {
      await page.getByRole("button", { name: button }).click();
      await confirm(page);
      await expect(facts(page)).toContainText(state);
    }
  });

  test("device_event_append_only: geçmiş silinemez", async ({ page }) => {
    await signedIn(page, "teknik");
    await page.goto("/database");
    await page.getByRole("button", { name: "Silmeyi dene" }).click();
    await expect(page.getByRole("status")).toContainText("Geçmiş kayıtları değiştirilemez.");
  });
});

test("Veritabanı ekranı: altı sorgu sonuç döndürür, trigger ve procedure tanımları görünür", async ({ page }) => {
  await signedIn(page, "teknik");
  await page.goto("/database");
  const run = page.getByRole("button", { name: "Çalıştır" });
  await expect(run).toHaveCount(6);
  const cards = page.locator("section").filter({ has: page.getByRole("button", { name: "Çalıştır" }) });
  for (let i = 0; i < 6; i++) {
    await run.nth(i).click();
    await expect(cards.nth(i).locator("tbody tr").first()).toBeVisible();
  }
  for (const name of ["sp_assign_device", "sp_return_device", "sp_record_calibration", "sp_close_service_order",
                      "device_status_guard", "device_log", "assignment_guard", "assignment_apply", "calibration_apply",
                      "service_order_guard", "service_order_apply", "device_event_append_only"]) {
    const item = page.locator("details").filter({ has: page.locator("summary", { hasText: new RegExp(`^${name}( —|$)`) }) });
    await item.locator("summary").click();
    await expect(item.locator("pre").first()).toContainText(name);
  }
});
