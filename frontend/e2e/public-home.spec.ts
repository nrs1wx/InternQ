import { expect, test } from "@playwright/test"

test("public home renders without workspace data", async ({ page }, testInfo) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/")
    await expect(page.getByRole("heading", { name: "Find the internship that fits your skills" })).toBeVisible()
    await expect(page.getByRole("link", { name: /I’m a student/ })).toHaveAttribute("href", "/register?role=student")
    await expect(page.getByRole("link", { name: /I’m an employer/ })).toHaveAttribute("href", "/register?role=employer")
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true })
  }
})
