import { expect, type Page, test as base } from "@playwright/test";

export const PASSWORD = "Demo-Parola-2026";

/** Her testte: sayfa hatası ve uygulama dışına giden istek olmamalı. */
export const test = base.extend<{ guard: void }>({
  guard: [async ({ page, baseURL }, use) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(`sayfa hatası: ${error.message}`));
    page.on("request", (request) => {
      if (!request.url().startsWith(baseURL!) && !request.url().startsWith("data:")) problems.push(`dış istek: ${request.url()}`);
    });
    await use();
    expect(problems).toEqual([]);
  }, { auto: true }]
});
export { expect };

export async function signIn(page: Page, account: "yonetici" | "teknik" | (string & {}), password = PASSWORD) {
  await page.goto("/");
  await page.fill("#email", account.includes("@") ? account : `${account}@izmet.example`);
  await page.fill("#password", password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

export async function signedIn(page: Page, account: "yonetici" | "teknik") {
  await signIn(page, account);
  await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible();
}

export const field = (page: Page, name: string) => page.locator(`#field-${name}`);
export const row = (page: Page, text: string) => page.locator("tbody tr").filter({ hasText: text });

export async function save(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Formu gönderir, beklenen hata iletisini doğrular ve formu kapatır. */
export async function saveFails(page: Page, message: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Kaydet" }).click();
  await expect(dialog.getByRole("alert")).toContainText(message);
  await dialog.getByRole("button", { name: "Vazgeç" }).click();
}

export const confirm = (page: Page) => page.getByRole("button", { name: "Onayla" }).click();

export async function search(page: Page, text: string) {
  await page.getByRole("searchbox").fill(text);
  await page.getByRole("searchbox").press("Enter");
}

export async function selectContaining(page: Page, name: string, text: string) {
  const option = field(page, name).locator("option").filter({ hasText: text });
  await expect(option).toHaveCount(1);
  await field(page, name).selectOption((await option.getAttribute("value"))!);
}
