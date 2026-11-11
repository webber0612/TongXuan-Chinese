import { expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

test("Book 1 lesson survives refresh and offline use", async ({ page, context }) => {
  const snapshot = async (name: string) => {
    const directory = process.env.TX_CAPTURE_DOM;
    if (!directory) return;
    mkdirSync(directory, { recursive: true });
    const html = await page.locator("body").evaluate((body) => body.innerHTML.replace(/\s(id|for|aria-labelledby|aria-describedby)="[^"]*"/g, " $1=\"<dynamic>\""));
    const file = join(directory, `${test.info().project.name}-${name}.html`);
    if (process.env.TX_COMPARE_DOM) expect(html).toBe(readFileSync(join(process.env.TX_COMPARE_DOM, `${test.info().project.name}-${name}.html`), "utf8"));
    writeFileSync(file, html, "utf8");
  };
  // Headless media playback varies by host; fetch the selected clip when play is called.
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () {
      if (this.src) void fetch(this.src);
      return Promise.resolve();
    };
  });
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("./");

  await expect(page.locator(".onboarding-modal-card")).toBeVisible();
  await page.locator(".onboard-custom-input").fill("測試學生");
  await page.getByRole("button", { name: /下一步：選擇學習字體/ }).click();
  await page.getByRole("button", { name: /完成設定/ }).click();
  await expect(page.locator(".tx-lesson-text")).toBeVisible();
  await page.locator(".classroom-topbar .classroom-back-btn").first().click();

  await expect(page.getByText("測試學生").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /開始今天的練習/ })).toBeVisible();
  await page.getByRole("button", { name: /開始今天的練習/ }).click();
  await expect(page.locator(".tx-lesson-text")).toBeVisible();
  await snapshot("text");
  await page.getByRole("button", { name: "全部聽一次" }).click();
  const textContinue = page.locator(".classroom-footer .next-btn");
  await expect(textContinue).toBeDisabled();
  await page.getByRole("button", { name: "我讀完了" }).click();
  await expect(textContinue).toBeEnabled();
  await expect.poll(() => requests.some((url) => /\/audio\/book1\/.*\.mp3/.test(url))).toBe(true);

  await page.getByRole("button", { name: "開始學生字" }).evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.locator(".hanzi-writer-svg-layer svg")).toBeVisible();
  await snapshot("characters");
  await expect.poll(() => requests.some((url) => /\/hanzi\/.*\.json/.test(url))).toBe(true);
  expect(requests.some((url) => url.includes("jsdelivr"))).toBe(false);

  for (let index = 0; index < 6; index += 1) {
    const nextChar = page.locator(".classroom-footer .next-btn");
    await expect(nextChar).toBeDisabled();
    await page.locator(".capsule-speaker-side-btn").click();
    await expect(nextChar).toBeDisabled();
    await page.locator('.info-card button[data-correct="false"]').first().click();
    await expect(nextChar).toBeDisabled();
    await page.locator('.info-card button[data-correct="true"]').click();
    await expect(nextChar).toBeEnabled();
    await nextChar.click();
    if (index === 0) {
      await page.locator(".classroom-topbar .classroom-back-btn").first().click();
      await page.getByRole("button", { name: /開始今天的練習/ }).click();
      await expect(page.locator(".hanzi-writer-svg-layer svg")).toBeVisible();
      await expect(page.locator(".pill-dot.active")).toContainText("我");
    }
  }
  await expect(page.locator(".quiz-container-full")).toBeVisible();
  await snapshot("quiz");
  await page.locator(".classroom-sound-toggle-btn").click();
  const count = await page.locator(".quiz-q-num").first().textContent();
  expect(count).toContain("第 1 題");
  let deliberatelyMissed = false;
  for (let index = 0; index < 30; index += 1) {
    if (!deliberatelyMissed) {
      await page.locator('.quiz-option-btn[data-correct="false"]').first().click();
      await expect(page.locator(".char-step-pill")).toContainText("/ 7");
      deliberatelyMissed = true;
    } else {
      await page.locator('.quiz-option-btn[data-correct="true"]').click();
    }
    if (index === 0) {
      await expect.poll(() => requests.some((url) => /\/audio\/feedback\/.*\.mp3/.test(url))).toBe(true);
    }
    const finish = page.locator(".quiz-finish-btn");
    if (await finish.count()) { await finish.click(); break; }
    await page.locator(".quiz-next-q-btn").click();
  }
  await expect(page.locator(".classroom-finish-screen")).toBeVisible();
  await snapshot("finish");
  await page.locator(".finish-return-btn").click();
  await expect(page.getByText(/已完成 1 \/ \d+ 關/)).toBeVisible();
  const earned = await page.evaluate(() => JSON.parse(localStorage.getItem("tongxuan_learners_list") || "[]").map((learner: { points?: { coins: number; stars: number } }) => learner.points));
  expect(earned.some((points: { coins: number; stars: number } | undefined) => points?.coins === 0 && points.stars === 0)).toBe(true);

  await page.reload();
  await expect(page.getByText(/已完成 1 \/ \d+ 關/)).toBeVisible();
  await expect(page.getByText("第 2 關").first()).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/已完成 1 \/ \d+ 關/)).toBeVisible();
  await context.setOffline(false);
  const reviewDebug = await page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem("tongxuan_skill_records") || "{}");
    const date = new Date(); date.setDate(date.getDate() - 1);
    const yesterday = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    for (const record of Object.values(records) as Array<{ dueDay: string }>) record.dueDay = yesterday;
    localStorage.setItem("tongxuan_skill_records", JSON.stringify(records));
    return Object.keys(records).length;
  });
  expect(reviewDebug).toBeGreaterThan(0);
  await page.getByRole("button", { name: /開始今天的練習/ }).click();
  await expect(page.locator(".lesson-review-screen")).toBeVisible();
  const previousLessonChars = new Set(["你", "我", "他", "好", "是", "不"]);
  let missedOne = false;
  for (let index = 0; index < 20; index += 1) {
    const review = page.locator(".lesson-review-screen");
    await expect(review).toHaveAttribute("data-review-level", "1");
    expect(previousLessonChars.has(await review.getAttribute("data-review-target") || "")).toBe(true);
    const canvas = review.locator("canvas");
    if (await canvas.count()) {
      const box = await canvas.boundingBox();
      if (!box) throw new Error("review writing canvas is not visible");
      await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.3);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.7, { steps: 4 });
      await page.mouse.up();
      await review.getByRole("button", { name: "寫好了" }).click();
    } else if (!missedOne) {
      const before = await review.locator(".char-step-pill").textContent();
      const count = Number(before?.split("/")[1]?.trim());
      await review.locator('.quiz-option-btn[data-correct="false"]').first().click();
      await expect(review.locator(".char-step-pill")).toContainText(`/ ${count + 1}`);
      missedOne = true;
    } else {
      await review.locator('.quiz-option-btn[data-correct="true"]').click();
    }
    await review.getByRole("button", { name: "下一題" }).click();
    if (!(await page.locator(".lesson-review-screen").count())) break;
  }
  await expect(page.locator(".tx-lesson-text")).toBeVisible();
});
