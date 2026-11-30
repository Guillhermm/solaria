"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { LuEllipsis, LuInfo, LuMoon, LuSearch, LuShare, LuSun } from "react-icons/lu";
import { useKiosk } from "@/kiosk/useKiosk";
import { useTheme } from "@/theme/useTheme";
import styles from "./Explore.module.css";
import { menuKey, openKey } from "./menu";

interface MoreMenuProps {
  onSearch: (opener: Element | null) => void;
  onShare?: () => void; // absent in a kiosk
  onAbout?: () => void; // Story's compact bar has no room for its About button
}

// Phone top bar: Search, Share and Theme behind one button (WAI-ARIA menu button pattern).
const MoreMenu = ({ onSearch, onShare, onAbout }: MoreMenuProps) => {
  const [open, setOpen] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const kiosk = useKiosk();
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusOn = useRef(0);

  type Action = "about" | "search" | "share" | "theme";
  const items: { action: Action; label: string; icon: ReactNode }[] = [
    ...(onAbout ? [{ action: "about" as const, label: "About this image", icon: <LuInfo aria-hidden /> }] : []),
    { action: "search", label: "Search", icon: <LuSearch aria-hidden /> },
    ...(onShare ? [{ action: "share" as const, label: "Share this view", icon: <LuShare aria-hidden /> }] : []),
    ...(kiosk
      ? []
      : [
          {
            action: "theme" as const,
            label: `Switch to ${theme === "light" ? "dark" : "light"} theme`,
            icon: theme === "light" ? <LuMoon aria-hidden /> : <LuSun aria-hidden />,
          },
        ]),
  ];

  // Search takes focus into its dialog and hands it back to this button; the others return here.
  const run = (action: Action) => {
    setOpen(false);
    if (action === "search") onSearch(buttonRef.current);
    // About takes focus to its panel's title.
    else if (action === "about") onAbout?.();
    else {
      buttonRef.current?.focus();
      if (action === "share") onShare?.();
      else toggleTheme();
    }
  };

  const itemEls = () => [...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];

  useEffect(() => {
    if (!open) return;
    itemEls()[focusOn.current]?.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !buttonRef.current?.contains(t)) setOpen(false);
    };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);

  const show = (index: number) => {
    focusOn.current = index;
    setOpen(true);
  };
  const close = (restore: boolean) => {
    setOpen(false);
    if (restore) buttonRef.current?.focus();
  };

  const onButtonKey = (e: KeyboardEvent) => {
    const index = openKey(e.key, items.length);
    if (index === null) return;
    e.preventDefault();
    show(index);
  };

  const onMenuKey = (e: KeyboardEvent) => {
    const els = itemEls();
    const next = menuKey(e.key, els.indexOf(document.activeElement as HTMLElement), els.length);
    if (next === null) return;
    // The mode shortcuts (E, C, L, T) and the rail's keys stay out of an open menu.
    e.stopPropagation();
    if (next === "close") {
      if (e.key === "Escape") e.preventDefault();
      close(e.key === "Escape");
      return;
    }
    e.preventDefault();
    els[next]?.focus();
  };

  return (
    <div className={styles.more}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.iconButton}
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? close(false) : show(0))}
        onKeyDown={onButtonKey}
        data-testid="more-button"
      >
        <LuEllipsis aria-hidden />
      </button>
      <div ref={menuRef} id={id} role="menu" aria-label="More" className={`${styles.moreMenu} ${styles.glass}`} hidden={!open} onKeyDown={onMenuKey}>
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={styles.moreItem}
            onClick={() => run(item.action)}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default MoreMenu;
