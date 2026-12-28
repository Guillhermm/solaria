import type { Page } from "@playwright/test";

export const mainNav = (page: Page) => page.getByRole("navigation", { name: "Main" });
export const menuButton = (page: Page) => mainNav(page).getByRole("button", { name: "Menu", exact: true });

// Below 48rem the header's links are in the menu (design.md 7.5): opens it there, does nothing above.
export const openMenu = async (page: Page) => {
  if (page.viewportSize()!.width < 768) await menuButton(page).click();
};
