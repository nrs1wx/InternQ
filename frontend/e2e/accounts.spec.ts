import { expect, test, type Page } from "@playwright/test"

// Runs against the real server with real clicks. It creates accounts, so use a test database.
const password = "Str0ng-pass-phrase"
const stamp = Date.now()

async function logOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click()
  await page.getByRole("button", { name: "Log out" }).click()
  await expect(page.getByRole("heading", { name: "Find your first internship" })).toBeVisible()
}

async function logIn(page: Page, email: string, secret = password) {
  await page.goto("/login")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(secret)
  await page.getByRole("button", { name: "Log in" }).click()
}

for (const role of ["employer", "student"] as const) {
  test(`${role}: register, reload, log out, log in, errors`, async ({ page }) => {
    const email = `${role}-${stamp}@example.com`
    const home = role === "employer" ? /\/employer$/ : /\/jobs$/
    await page.goto("/")
    await page.getByRole("link", { name: "Create profile" }).click()
    await page.getByRole("link", { name: role === "student" ? /looking for an internship/ : /looking for interns/ }).click()
    await page.getByLabel("First name").fill("Test")
    await page.getByLabel("Last name").fill(role)
    if (role === "employer") await page.getByLabel("Company name").fill("Test Studio")
    await page.getByLabel("Email").fill(email)
    await page.getByLabel("Password", { exact: true }).fill("123")
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByRole("alert")).toContainText("too short")
    await page.getByLabel("Password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page).toHaveURL(home)
    await page.reload()
    await expect(page).toHaveURL(home)
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible()
    await logOut(page)

    await page.goto("/jobs")
    await expect(page).toHaveURL(/\/login$/)
    await logIn(page, email, "wrong-password")
    await expect(page.getByRole("alert")).toHaveText("Wrong email or password.")
    await page.getByLabel("Password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Log in" }).click()
    await expect(page).toHaveURL(home)
    await logOut(page)

    await page.goto(`/register?role=${role}`)
    await page.getByLabel("First name").fill("Second")
    await page.getByLabel("Last name").fill("Person")
    if (role === "employer") await page.getByLabel("Company name").fill("Other Studio")
    await page.getByLabel("Email").fill(email)
    await page.getByLabel("Password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByRole("alert")).toHaveText("An account with this email already exists.")
  })
}

test("an application from a student reaches the employer", async ({ page }) => {
  const title = `Data Intern ${stamp}`
  await logIn(page, `employer-${stamp}@example.com`)
  await expect(page).toHaveURL(/\/employer$/)
  // Publish the internship through the API, with the same session and CSRF token as the page.
  const state = await (await page.request.get("/api/v1/state")).json()
  const company = state.companies.find((c: { owner_id: string }) => c.owner_id === state.actor.id)
  const token = (await page.context().cookies()).find(c => c.name === "csrftoken")!.value
  const created = await page.request.post("/api/v1/actions", { headers: { "X-CSRFToken": token, Origin: new URL(page.url()).origin },
    data: { action: "job", company: company.id, title, field: "Data", city: "Almaty", description: "Test", status: "published" } })
  expect(created.status()).toBe(200)
  const { id } = await created.json()
  await logOut(page)

  await logIn(page, `student-${stamp}@example.com`)
  await expect(page).toHaveURL(/\/jobs$/)
  await page.goto("/jobs/" + id)
  await page.getByRole("button", { name: "Apply now" }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Submit application" }).click()
  await expect(page.getByRole("link", { name: "Applied" })).toBeVisible()
  await logOut(page)

  await logIn(page, `employer-${stamp}@example.com`)
  await expect(page).toHaveURL(/\/employer$/)
  await page.goto("/applications")
  await expect(page.getByRole("button", { name: new RegExp(title) }).first()).toBeVisible()
})
