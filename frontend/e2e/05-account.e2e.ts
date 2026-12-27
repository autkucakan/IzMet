import { expect, field, save, saveFails, signedIn, signIn, test } from "./helpers";
import type { Page } from "@playwright/test";

const NEW_PASSWORD = "Yeni-Parola-2026";

async function fillPasswords(page: Page, current: string, next: string, repeat = next) {
  await page.getByRole("button", { name: "Parola değiştir" }).click();
  await field(page, "current_password").fill(current);
  await field(page, "new_password").fill(next);
  await field(page, "new_password_confirm").fill(repeat);
}

test("kullanıcı parolasını değiştirir; eski parola ile girilemez", async ({ page }) => {
  await signedIn(page, "teknik");
  await fillPasswords(page, "yanlis-parola", NEW_PASSWORD);
  await saveFails(page, "Mevcut parola hatalı.");
  await fillPasswords(page, "Demo-Parola-2026", NEW_PASSWORD, `${NEW_PASSWORD}x`);
  await saveFails(page, "Yeni parolalar aynı değil.");

  await fillPasswords(page, "Demo-Parola-2026", NEW_PASSWORD);
  await save(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible();

  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await signIn(page, "teknik");
  await expect(page.getByRole("alert")).toContainText("E-posta veya parola hatalı.");
  await signIn(page, "teknik", NEW_PASSWORD);
  await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible();
});

test("pasif hesap ve yanlış parola reddedilir", async ({ page }) => {
  for (const [account, password] of [["ayrilan", "Demo-Parola-2026"], ["yonetici", "yanlis-parola"]]) {
    await signIn(page, account, password);
    await expect(page.getByRole("alert")).toContainText("E-posta veya parola hatalı.");
  }
});

test("telefon genişliği ve İngilizce arayüz", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signedIn(page, "yonetici");
  await page.getByRole("button", { name: "Diğer" }).click();
  await page.getByRole("button", { name: "Parola değiştir" }).click();
  await expect(field(page, "current_password")).toBeVisible();
  await page.getByRole("button", { name: "Vazgeç" }).click();
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
});
