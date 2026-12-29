import { expect, test } from "@playwright/test"

const actor = { id: "a", name: "Alex Example", role: "student", headline: "", city: "", open_to_work: true, links: {}, skills: [], education: [], experience: [], projects: [], languages: {}, certificates: [], preferences: {}, resumes: [], years: null }
const state = {
  actor, people: [], companies: [], jobs: [], activity: {}, applications: [], posts: [],
  connections: [], notifications: [], invitations: [], following: [], skills: [], saved_searches: [], learning: [],
  premium_requests: [], community: { groups: [], events: [], recommendations: [], reviews: [], proposals: [], templates: [], external: [], tags: [], companies_followed: [] },
  analytics: { bands: {}, skills: [], applications: {} },
  threads: [{ id: "thread", other_id: "b", other: "Sam Example", messages: [
    { id: "m1", sender_id: "b", body: "Hello", at: "2026-12-29T10:00:00Z", read: false },
    { id: "m2", sender_id: "a", body: "Hi", at: "2026-12-29T10:01:00Z", read: true }
  ] }]
}

test("messenger adapts to desktop and mobile", async ({ page }) => {
  const current = structuredClone(state)
  await page.route("**/api/v1/state**", route => route.fulfill({ json: current }))
  await page.route("**/api/v1/actions", async route => {
    const payload = route.request().postDataJSON()
    if (payload.action === "read_thread") {
      for (const message of current.threads[0].messages) {
        if (payload.messages.includes(message.id)) message.read = true
      }
    }
    await route.fulfill({ json: { ok: true } })
  })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/messaging")
  await expect(page.getByText("Sam Example").first()).toBeVisible()
  await expect(page.locator(".thread-meta b")).toHaveText("1")
  await page.locator(".messenger-thread").click()
  await expect(page.getByPlaceholder("Write a message...")).toBeVisible()
  await expect(page.locator(".thread-meta b")).toHaveCount(0)
  await expect(page.locator(".site-footer")).toHaveCount(0)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole("link", { name: "Back" }).click()
  await expect(page.locator(".messenger-sidebar")).toBeVisible()
  await page.locator(".messenger-thread").click()
  await expect(page.getByPlaceholder("Write a message...")).toBeVisible()
  await page.getByRole("link", { name: "Back" }).click()
  await expect(page.locator(".messenger-sidebar")).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
