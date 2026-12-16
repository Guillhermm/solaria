import Link from "next/link";
import Search from "@/components/search/Search";
import { getContent } from "@/content/load";
import { buildSearchIndex } from "@/search/build";
import ThemeSwitcher from "../ThemeSwitcher";
import AnchorLink from "./AnchorLink";
import styles from "./Header.module.css";

const Header = () => (
  <header className={styles.header}>
    <Link href="/" className={styles.wordmark}>
      <span aria-hidden className={styles.mark} />
      Solaria
    </Link>
    <nav aria-label="Main" className={styles.nav}>
      <Search variant="header" index={buildSearchIndex(getContent())} />
      {/* Phones: this row scrolls sideways (Search and the theme switch stay put); tablets: the
          collection's long name takes two lines. */}
      <div className={styles.links}>
        <AnchorLink href="/#journeys">Journeys</AnchorLink>
        <Link href="/roman/" className={styles.long}>
          Nancy Grace Roman&rsquo;s Collection
        </Link>
        <Link href="/about/">About</Link>
      </div>
      <ThemeSwitcher />
    </nav>
  </header>
);

export default Header;
