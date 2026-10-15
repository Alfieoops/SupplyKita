import { expect, test, type Browser, type Page } from "@playwright/test";

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url).pathname;

async function signedIn(browser: Browser, role: "Supplier" | "Contractor"): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page).toHaveURL(role === "Supplier" ? "/supplier" : "/contractor");
  return page;
}

test("contractor messages a supplier with a photo; supplier replies live; contractor sees Seen", async ({ browser }) => {
  test.setTimeout(90_000);
  const question = `E2E: Do you deliver to Tuaran? ${Date.now()}`;
  const contractor = await signedIn(browser, "Contractor");
  await contractor.getByRole("button", { name: "Browse Catalog" }).click();
  await contractor.getByTestId("material-card").filter({ hasText: "Portland Cement 50kg" })
    .getByRole("button", { name: "Borneo Building Supplies" }).click();
  await contractor.getByRole("button", { name: "Message supplier" }).click();
  await expect(contractor).toHaveURL(/\/contractor\/messages\?c=\d+/);
  await contractor.getByLabel("Message").fill(question);
  await contractor.getByLabel("Attach a photo or PDF").setInputFiles(fixture("sand.png"));
  await contractor.getByRole("button", { name: "Send" }).click();
  await expect(contractor.getByTestId("thread").getByText(question)).toBeVisible();

  const supplier = await signedIn(browser, "Supplier");
  await expect(supplier.locator("aside nav button", { hasText: "Messages" })).toContainText(/\d/);
  await supplier.locator("aside nav button", { hasText: "Messages" }).click();
  await supplier.getByRole("button", { name: /Maju Bina Construction/ }).click();
  await expect(supplier.getByTestId("thread").getByText(question)).toBeVisible();
  const photo = supplier.getByTestId("thread").getByRole("img", { name: "Attachment" }).last();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await supplier.getByLabel("Message").fill("E2E: Yes, every Tuesday.");
  await supplier.getByRole("button", { name: "Send" }).click();

  await expect(contractor.getByTestId("thread").getByText("E2E: Yes, every Tuesday.")).toBeVisible();
  await expect(contractor.getByTestId("thread").getByText("Seen", { exact: true })).toBeVisible();
});
