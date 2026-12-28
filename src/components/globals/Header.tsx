import Link from "next/link";
import Search from "@/components/search/Search";
import { getContent } from "@/content/load";
import { buildSearchIndex } from "@/search/build";
import MainNav from "./MainNav";
import styles from "./Header.module.css";

const Header = () => (
  <header className={styles.header}>
    <Link href="/" className={styles.wordmark}>
      <span aria-hidden className={styles.mark} />
      Solaria
    </Link>
    <MainNav search={<Search variant="header" index={buildSearchIndex(getContent())} />} />
  </header>
);

export default Header;
