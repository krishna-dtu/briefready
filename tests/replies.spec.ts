import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const clip = (p: Page) => p.getByRole("dialog");
async function tryExample(page: Page) {
  await button(page, "Bakery website").click();
  await button(page, "Review request").click();
  await button(page, "Questions").click();
  await page.locator(".Questions").nth(1).getByText("Record reply").click();
  await expect(clip(page)).toContainText("contact page");
  await expect(button(page, "Update brief")).toBeDisabled();
}
async function fill(page: Page) {
  await page
    .getByLabel("Client’s answer")
    .fill("Send each enquiry to our store inbox.");
  await page.getByLabel("Brief and checklist").check();
  await expect(button(page, "Update brief")).toBeDisabled();
  await page
    .getByLabel("Agreed deliverable")
    .fill("Connect the enquiry form to the store inbox");
  await button(page, "Update brief").click();
  await expect(page.getByText("1 reply recorded")).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
});
test("client reply, scope change, history and reversible decisions", async ({
  page,
}) => {
  await tryExample(page);
  await fill(page);
  await expect(page.locator(".Questions")).toHaveCount(5);
  await button(page, "Checklist").click();
  const task = page.getByRole("checkbox", { name: /Connect the enquiry/ });
  await task.check();
  await button(page, "Brief").click();
  await expect(page.locator(".Brief")).toContainText(["Send each enquiry"]);
  await expect(page.locator(".source")).not.toContainText("inbox");
  await button(page, "Review reply").click();
  await page
    .getByLabel("Client’s answer")
    .fill("Use the phone number only. Leave the form out.");
  await page.getByLabel("Out of scope").check();
  await button(page, "Update brief").click();
  await button(page, "Checklist").click();
  await expect(task).toHaveCount(0);
  await button(page, "Changes (2)").click();
  await expect(
    page.locator(".changeLog").first().locator(".before"),
  ).toContainText("store inbox");
  await expect(
    page.locator(".changeLog").first().locator(".after"),
  ).toContainText("Out of scope");
  await button(page, "Review reply").click();
  await button(page, "Reopen").click();
  await button(page, "Reopen question").click();
  await button(page, "Questions").click();
  await expect(page.locator(".Questions")).toHaveCount(6);
  await expect(page.locator(".Questions").nth(1)).toContainText("contact page");
});
test("resume in a clean browser with tasks, flags and edits intact", async ({
  page,
  browser,
  baseURL,
}) => {
  await tryExample(page);
  await fill(page);
  await button(page, "Checklist").click();
  await page.getByRole("checkbox", { name: /Connect the enquiry/ }).check();
  await button(page, "Findings").click();
  await button(page, "Flag Photo gallery").click();
  await button(page, "Brief").click();
  await button(page, "Edit brief entry 1").click();
  await page.getByLabel("Draft wording").fill("Spring launch");
  await button(page, "Save changes").click();
  await button(page, "Save review").click();
  const event = page.waitForEvent("download");
  await button(page, "Save working file (.json)").click();
  const d = await event,
    buffer = await readFile(await d.path());
  expect(d.suggestedFilename()).toBe("briefready-review.json");
  const restored = await browser.newPage({ baseURL });
  try {
    await restored.goto("/");
    await restored.waitForLoadState("networkidle");
    await restored
      .getByLabel("Review file")
      .setInputFiles({
        name: d.suggestedFilename(),
        mimeType: "application/json",
        buffer,
      });
    await expect(restored.locator(".Unclear")).toContainText("Photo gallery");
    await button(restored, "Brief").click();
    await expect(restored.locator(".Brief").first()).toContainText(
      "Spring launch",
    );
    await button(restored, "Checklist").click();
    await expect(
      restored.getByRole("checkbox", { name: /Connect the enquiry/ }),
    ).toBeChecked();
    await button(restored, "Changes (1)").click();
    await expect(clip(restored)).toContainText("store inbox");
  } finally {
    await restored.close();
  }
});
test("corrupt working files leave the editor available", async ({ page }) => {
  for (const data of [
    "{",
    "null",
    "[]",
    JSON.stringify({ source: "Imported text", version: "briefready/2.1" }),
  ]) {
    await page
      .getByLabel("Review file")
      .setInputFiles({
        name: "test.json",
        mimeType: "application/json",
        buffer: Buffer.from(data),
      });
    await expect(page.locator("#error")).toContainText("valid BriefReady");
  }
  await tryExample(page);
});
test("mobile reply editor and history pass automated accessibility scans", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await tryExample(page);
  const check = async () => {
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((i) => [i.id, i.nodes.map((n) => n.target)]),
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  };
  await check();
  await fill(page);
  await button(page, "Changes (1)").click();
  await check();
});
test("a slow cloud request can be cancelled and reviewed locally", async ({
  page,
}) => {
  await page.route("**/api/health", (r) =>
    r.fulfill({ json: { cloudAvailable: true } }),
  );
  await page.route("**/api/analyze", async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await r.fulfill({ json: { items: [] } });
  });
  await page.reload();
  await button(page, "Include Gemini review").click();
  await button(page, "Allow for this review").click();
  await button(page, "Bakery website").click();
  await button(page, "Review request").click();
  await button(page, "Cancel review").click();
  await button(page, "Use browser only").click();
  await button(page, "Review request").click();
  await expect(page.locator(".Confirmed")).toContainText("Website");
});
