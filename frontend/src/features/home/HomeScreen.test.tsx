// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ChildPortalPage } from "../../pages/ChildPortalPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;

async function renderStaticHome() {
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById("root")!);
  await act(async () => {
    root.render(
      <ChildPortalPage />,
    );
  });
}

function click(element: Element | null | undefined) {
  if (!element) throw new Error("element to click was not found");
  return act(async () => { (element as HTMLElement).click(); });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
});

describe("static home", () => {
  it("shows exactly one primary action and no backend lesson hero", async () => {
    await renderStaticHome();
    expect(document.querySelectorAll(".tx-button-primary")).toHaveLength(1);
    expect(document.querySelector(".tx-button-primary")?.textContent).toContain("開始今天的練習");
    expect(document.querySelector(".official-lesson-hero")).toBeNull();
    expect(document.querySelector(".tx-hero-level-title")?.textContent).toBeTruthy();
  });

  it("starts a new learner from zero stars and no streak", async () => {
    await renderStaticHome();
    expect(document.querySelector(".tx-stat-stars")?.textContent).toBe("0");
    expect(document.querySelector(".tx-stat-streak")?.textContent).toBe("0");
  });

  it("unlocks only the first stop of the path for a new learner", async () => {
    await renderStaticHome();
    const stops = Array.from(document.querySelectorAll<HTMLButtonElement>(".tx-stop"));
    expect(stops.length).toBeGreaterThan(1);
    expect(stops[0].disabled).toBe(false);
    expect(stops.slice(1).every((stop) => stop.disabled)).toBe(true);
  });

  it("starts book 1 lesson 1 with its lesson text, then moves on to the characters", async () => {
    await renderStaticHome();
    expect(document.querySelector(".tx-hero-level-title")?.textContent).toBe("你好");
    await click(document.querySelector(".tx-button-primary"));
    expect(document.querySelector(".tx-home")).toBeNull();
    expect(document.querySelectorAll(".tx-lesson-line").length).toBeGreaterThan(3);
    expect((document.querySelector(".classroom-footer .next-btn") as HTMLButtonElement).disabled).toBe(true);
    for (const line of Array.from(document.querySelectorAll(".tx-lesson-line-button"))) await click(line);
    await click(Array.from(document.querySelectorAll(".classroom-footer button")).find((button) => button.textContent?.includes("我讀完了")));
    await click(Array.from(document.querySelectorAll("button")).find((button) => button.textContent?.includes("開始學生字")));
    expect(document.body.textContent).toContain("下一個生字");
    expect(document.querySelector(".classroom-footer .next-btn")?.hasAttribute("disabled")).toBe(true);
  });

  it("opens the menu as a dialog and closes it again", async () => {
    await renderStaticHome();
    await click(document.querySelector(".tx-avatar-button"));
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.querySelectorAll(".tx-segment-option[aria-pressed='true']").length).toBeGreaterThanOrEqual(3);
    await click(dialog?.querySelector(".tx-icon-button"));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

});
