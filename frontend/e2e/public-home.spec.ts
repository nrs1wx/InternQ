import { expect, test } from "@playwright/test"

test("public home renders for a guest", async ({ page }, testInfo) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/")
    await expect(page.getByRole("heading", { name: "Find your first internship" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login")
    await expect(page.getByRole("link", { name: "Create profile" })).toHaveAttribute("href", "/register")
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true })
  }
})
