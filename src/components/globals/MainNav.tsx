"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { LuMenu, LuX } from "react-icons/lu";
import { samePath } from "@/navigation/anchor";
import ThemeSwitcher from "../ThemeSwitcher";
import AnchorLink from "./AnchorLink";
import styles from "./Header.module.css";

// design.md 7.5: from 48rem up the links are a row; below it the same element is the panel that
// the menu button discloses, so the links (and AnchorLink's pending jump) stay mounted.
const MainNav = ({ search }: { search: ReactNode }) => {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);

  // On the document, not on the nav: Safari does not focus a button that is clicked.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const leave = (e: Event) => {
      const at = e.target as Node;
      if (!linksRef.current?.contains(at) && !buttonRef.current?.contains(at)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    document.addEventListener("keydown", onKey);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", close);
    };
  }, [open]);

  // A chosen link closes the panel. An anchor moves focus to its heading (AnchorLink); any other
  // link hands it to the button (from 48rem up there is no button and focus stays on the link).
  const onChoose = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    setOpen(false);
    if (!link.hash) buttonRef.current?.focus();
  };

  const current = (path: string) => (samePath(path, pathname) ? "page" : undefined);

  return (
    <nav aria-label="Main" className={styles.nav}>
      {search}
      <ThemeSwitcher className={styles.phoneOnly} />
      <button
        ref={buttonRef}
        type="button"
        className={styles.menu}
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {open ? <LuX aria-hidden /> : <LuMenu aria-hidden />}
      </button>
      <div ref={linksRef} id={id} className={styles.links} data-open={open || undefined} onClick={onChoose}>
        <AnchorLink href="/#journeys">Journeys</AnchorLink>
        <Link href="/roman/" className={styles.long} aria-current={current("/roman/")}>
          Nancy Grace Roman&rsquo;s Collection
        </Link>
        <Link href="/about/" aria-current={current("/about/")}>
          About
        </Link>
      </div>
      <ThemeSwitcher className={styles.wideOnly} />
    </nav>
  );
};

export default MainNav;
