import { test, expect, type Route } from "@playwright/test";

test.describe("Desktop chat panel viewport regression", () => {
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

  test("1315x587 desktop keeps composer visible after a reply", async ({ page }) => {
    await page.setViewportSize({ width: 1315, height: 587 });

    await page.route("**/api/settings", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          settings: { greeting: "Ahla! La shu baddak el sneakers?" },
        }),
      })
    );
    await page.route("**/api/chat", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: "desktop-layout-answer",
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
      })
    );

    await page.goto("/#concierge", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Find your next pair" }).last()
    ).toBeVisible();
    await expect(page.getByText("Ahla! La shu baddak el sneakers?")).toBeVisible();

    // Position the chat panel at the top of the viewport, just below the
    // sticky site header, the way a desktop user would see it.
    await page.evaluate(() => {
      const concierge = document.getElementById("concierge");
      const header = document.querySelector("header");
      const headerHeight = header?.getBoundingClientRect().height ?? 80;
      const top =
        (concierge?.getBoundingClientRect().top ?? 0) + window.scrollY - headerHeight - 16;
      window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
    });

    const messageInput = page.getByRole("textbox", {
      name: "Ask the sneaker recommendation assistant",
    });
    const sendButton = page.getByRole("button", { name: "Send" });

    await messageInput.fill("hi");
    await sendButton.click();
    await expect(
      page.getByText("testa3melon aktar shi", { exact: false })
    ).toBeVisible();

    // Desktop panel must fit the viewport: only the messages area scrolls.
    const layout = await page.evaluate(() => {
      const transcript = document.querySelector<HTMLElement>("[role='log']");
      const panel = transcript?.parentElement as HTMLElement | null;
      const panelStyle = panel ? getComputedStyle(panel) : null;
      const transcriptStyle = transcript ? getComputedStyle(transcript) : null;
      return {
        panelDisplay: panelStyle?.display ?? null,
        panelClass: panel?.className ?? "",
        panelHeight: panel?.getBoundingClientRect().height ?? 0,
        transcriptOverflowY: transcriptStyle?.overflowY ?? null,
        viewportHeight: window.innerHeight,
      };
    });

    expect(layout.panelDisplay).toBe("grid");
    expect(layout.panelClass).toContain("minmax(0,1fr)");
    expect(layout.transcriptOverflowY).toBe("auto");
    expect(layout.panelHeight).toBeLessThanOrEqual(layout.viewportHeight + 1);

    // The composer must remain in the visible viewport after the reply,
    // without requiring the user to scroll the whole page.
    await expect(messageInput).toBeVisible();
    await expect(sendButton).toBeVisible();
    await expect(messageInput).toBeInViewport();
    await expect(sendButton).toBeInViewport();
  });
});
