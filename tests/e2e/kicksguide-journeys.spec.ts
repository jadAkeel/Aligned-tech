import { test, expect, type Route } from "@playwright/test";

test.describe("KicksGuide Boutique Concierge End-to-End Journeys", () => {
  test.beforeEach(async ({ page }) => {
    const image = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    );
    const fulfillImage = (route: Route) =>
      route.fulfill({ status: 200, contentType: "image/png", body: image });

    await page.route("**/_next/image?**", fulfillImage);
    await page.route("https://images.pexels.com/**", fulfillImage);
  });

  test("Journey 1: Storefront browsing & catalogue filtering", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/KicksGuide/);


    await expect(page.locator("h1")).toContainText("Engineered sneaker fit");


    const catalogueSection = page.locator("#catalog-preview");
    await expect(catalogueSection).toBeVisible();


    const filterButtons = page.locator("button:has-text('Road Running')");
    await expect(filterButtons.first()).toBeVisible();


    await filterButtons.first().click();


    const productCard = page.locator("text=Pace One").first();
    await expect(productCard).toBeVisible();
  });

  test("Journey 1b: navigation state and chat scrolling stay within the active view", async ({ page }) => {
    await page.route("**/api/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: "test-answer",
            sender: "assistant",
            timestamp: "Just now",
            text: "Ahla! Hayda jawab tajribe mnasib lal talab.",
            scriptDir: "ltr",
            recommendedProducts: [],
          },
          meta: {
            conversationId: "00000000-0000-4000-8000-000000000099",
            reportCapabilityToken: "test-capability",
          },
        }),
      });
    });

    await page.goto("/#concierge", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Find your next pair" }).last()).toBeVisible();
    await expect(page.getByText("Grounding Checked")).toHaveCount(0);
    await expect(page.getByText("Technical Standards")).toHaveCount(0);

    await page.locator("#concierge form").evaluate((element) => element.scrollIntoView({ behavior: "instant", block: "end" }));
    const before = await page.evaluate(() => window.scrollY);
    await page.getByRole("textbox", { name: "Ask the sneaker recommendation assistant" }).fill("Baddi shoe size 42 lal mashy");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Hayda jawab tajribe", { exact: false })).toBeVisible();
    await page.waitForTimeout(350);
    const after = await page.evaluate(() => window.scrollY);
    expect(Math.abs(after - before)).toBeLessThan(8);
    const transcriptTop = await page.getByRole("log").evaluate((element) => element.getBoundingClientRect().top);
    const latestMessageTop = await page.locator("[data-message]").last().evaluate((element) => element.getBoundingClientRect().top);
    expect(latestMessageTop).toBeGreaterThanOrEqual(transcriptTop - 2);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login(\?error=unavailable)?$/);
    await page.goto("/");
    await page.getByRole("link", { name: "Catalogue", exact: true }).click();
    await expect(page).toHaveURL(/\/#catalog-preview$/);
  });

  test("Journey 1c: progressive greeting and useful no-match recovery", async ({ page }) => {
    const sentMessages: string[] = [];
    await page.route("**/api/settings", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        settings: { greeting: "Ahla! La shu baddak el sneakers?" },
      }),
    }));
    await page.route("**/api/chat", async (route) => {
      const body = route.request().postDataJSON() as { message: string };
      sentMessages.push(body.message);
      const acceptedBudget = body.message === "Budget $135";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: acceptedBudget ? "accepted-budget" : "exact-budget-gap",
            sender: "assistant",
            timestamp: "Just now",
            text: acceptedBudget
              ? "Tamam, 3addalet el budget la $135. Longway mawjoud b-size EU 45."
              : "3anna Longway lal mashy b-size EU 45, bas se3ro $135 w budgetak $80. A2rab 7al iza fik t3alle el budget la $135. Baddak 3addellak el budget la $135?",
            scriptDir: "ltr",
            recommendedProducts: [],
            refinements: acceptedBudget ? undefined : ["Budget $135", "Nballish men jdid"],
          },
          meta: {},
        }),
      });
    });

    await page.goto("/#concierge", { waitUntil: "networkidle" });
    await expect(page.getByText("Ahla! La shu baddak el sneakers?")).toBeVisible();
    const greetingMessage = page.getByRole("log").locator("[data-message]").first();
    await expect(greetingMessage).not.toContainText(/\bsize\b|\bbudget\b|\bmen\b|\bwomen\b/i);

    await page.getByRole("textbox", { name: "Ask the sneaker recommendation assistant" })
      .fill("mashy size 45 men budget 80");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("3anna Longway", { exact: false })).toBeVisible();
    await expect(page.getByText("Fine n3addel:")).toBeVisible();
    await expect(page.getByRole("button", { name: "Budget $135" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Nazzil el budget" })).toHaveCount(0);

    await page.getByRole("button", { name: "Budget $135" }).click();
    await expect(page.getByText("Tamam, 3addalet el budget", { exact: false })).toBeVisible();
    expect(sentMessages).toEqual(["mashy size 45 men budget 80", "Budget $135"]);
  });

  test("Journey 1d: mobile chat uses page scrolling and keeps controls readable", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.route("**/api/settings", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        settings: { greeting: "Ahla! La shu baddak el sneakers?" },
      }),
    }));
    await page.route("**/api/chat", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          id: "mobile-answer",
          sender: "assistant",
          timestamp: "Just now",
          text: "La shu baddak testa3melon aktar shi—running, mashy, gym, lifestyle, aw shi tene?",
          scriptDir: "ltr",
          recommendedProducts: [],
        },
        meta: {
          conversationId: "00000000-0000-4000-8000-000000000099",
          reportCapabilityToken: "test-capability",
        },
      }),
    }));

    await page.goto("/#concierge", { waitUntil: "networkidle" });
    await page.getByRole("textbox", { name: "Ask the sneaker recommendation assistant" }).fill("Hi");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("testa3melon", { exact: false })).toBeVisible();

    const layout = await page.evaluate(() => {
      const transcript = document.querySelector<HTMLElement>("[role='log']");
      const customerMessage = [...document.querySelectorAll<HTMLElement>("[data-message]")]
        .find((element) => element.textContent?.includes("Hi"));
      const customerHeader = customerMessage?.querySelector<HTMLElement>("div > div > div");
      const labels = customerHeader?.querySelectorAll<HTMLElement>("span");
      const you = labels?.[0]?.getBoundingClientRect();
      const timestamp = labels?.[1]?.getBoundingClientRect();

      return {
        bodyFitsViewport: document.body.scrollWidth <= window.innerWidth,
        transcriptOverflow: transcript ? getComputedStyle(transcript).overflowY : null,
        customerLabelGap: you && timestamp ? timestamp.left - you.right : 0,
      };
    });

    expect(layout.bodyFitsViewport).toBe(true);
    expect(layout.transcriptOverflow).toBe("visible");
    expect(layout.customerLabelGap).toBeGreaterThanOrEqual(12);
    await expect(page.getByRole("button", { name: "Finish & view report" })).toHaveCSS("white-space", "nowrap");
  });

  test("Journey 2: Product comparison modal and concierge handoff", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });


    await expect(async () => {
      await page.locator("button:has-text('+ Compare')").first().click();
      await expect(page.locator("button:has-text('✓ Comparing')")).toHaveCount(1, { timeout: 1000 });
    }).toPass({ timeout: 10000 });


    await page.locator("button:has-text('+ Compare')").first().click();
    await expect(page.locator("button:has-text('✓ Comparing')")).toHaveCount(2);


    const compareBarButton = page.locator("button:has-text('Compare Side-by-Side')");
    await expect(compareBarButton).toBeVisible();


    await compareBarButton.click();


    const modal = page.locator("div[role='dialog']");
    await expect(modal).toBeVisible();
    await expect(modal).toContainText("Compare Sneaker Silhouettes");
    await expect(modal).toContainText("Cushioning Profile");
    await expect(modal).toContainText("Support Level");


    const askConciergeBtn = modal.locator("button:has-text('Ask Concierge to Compare')").first();
    await expect(askConciergeBtn).toBeVisible();
    await askConciergeBtn.click();


    await expect(modal).not.toBeVisible();
    const chatSection = page.locator("#concierge");
    await expect(chatSection).toBeVisible();
  });

  test("Journey 3: Operations dashboard requires owner login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login(\?error=unavailable)?$/);
    await expect(page.getByRole("heading", { name: "Owner Portal Sign In" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Boutique Owner Dashboard" })).toHaveCount(0);
  });

  test("Journey 3b: forged browser storage cannot bypass owner authentication", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("kg_owner_token", "forged-owner-token");
      localStorage.setItem("kg_user_role", "owner");
    });

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login(\?error=unavailable)?$/);
    await expect(page.getByRole("heading", { name: "Owner Portal Sign In" })).toBeVisible();
  });

  test("Journey 4: Owner security enforcement on mutation endpoints", async ({ request }) => {

    const patchRes = await request.patch("/api/catalog/products/pace-one", {
      data: { priceAmount: 145 },
    });
    expect(patchRes.status()).toBe(401);
    const patchBody = await patchRes.json();
    expect(patchBody.error).toContain("Missing authentication token");


    const settingsRes = await request.post("/api/settings", {
      data: {
        modelName: "gemini-3.5-flash",
        systemPrompt: "Unauthenticated attacker trying to overwrite prompt",
        temperature: 0.5,
        maxOutputTokens: 1024,
        personalityTraits: {
          dialectFormality: "casual_beirut",
          englishSneakerTerms: true,
          groundingEnforcement: "strict_zero_tolerance",
          conciseness: "high",
        },
      },
    });
    expect(settingsRes.status()).toBe(401);


    const visualRes = await request.post("/api/catalog/approve-visual-analysis", {
      data: {
        productId: "pace-one",
        silhouette: "running",
        apparentMaterials: ["mesh"],
        primaryColor: "Navy",
        closureType: "laces",
      },
    });
    expect(visualRes.status()).toBe(401);
  });

  test("Journey 5: Invalid scoped consultation reports fail closed", async ({ page }) => {
    await page.goto("/report/demo-run-10k");

    await expect(page.locator("h1")).toContainText("Report Not Found or Token Revoked");
    await expect(page.locator("text=Sneaker Recommendation Report")).not.toBeVisible();
  });
});
