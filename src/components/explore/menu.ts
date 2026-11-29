// WAI-ARIA menu button pattern: which item a key moves focus to in a menu of `count` items,
// "close" for Escape and Tab, or null for a key the menu leaves alone.
export const menuKey = (key: string, index: number, count: number): number | "close" | null => {
  if (key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "Escape" || key === "Tab") return "close";
  return null;
};

// The item a key on the closed menu button opens the menu on, or null to leave the key alone.
// Enter and Space open it through the button's click, on the first item.
export const openKey = (key: string, count: number): number | null => {
  if (key === "ArrowDown") return 0;
  if (key === "ArrowUp") return count - 1;
  return null;
};
