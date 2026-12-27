import Image from "next/image";
import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import type { ImageManifest } from "@/content/types";
import styles from "./NewYearBand.module.css";

// design.md 17: the seasonal band on Home, between the hero and the Roman band. No image
// (newYearImage: out of season or not approved), no band.
const NewYearBand = ({ image, tileBaseUrl }: { image?: ImageManifest; tileBaseUrl: string }) => {
  if (!image) return null;
  const { width, height } = image.tiles.thumbnail;
  return (
    <section className={styles.band} aria-labelledby="new-year-title">
      <span className={styles.frame}>
        <Image src={`${tileBaseUrl}/${image.id}/thumbnail.jpg`} width={width} height={height} alt="" unoptimized />
      </span>
      <div className={styles.text}>
        <div className={styles.head}>
          <p className={styles.eyebrow}>Happy New Year</p>
          <h2 id="new-year-title" className={styles.heading}>
            Five years since Webb&rsquo;s launch
          </h2>
        </div>
        <div className={styles.body}>
          <p className={styles.lede}>
            Webb launched on 25 December 2021. In its first deep field you see galaxies whose light traveled for more than 4 billion years.
          </p>
          <Link className={styles.all} href="/deep-field/">
            Explore Webb&rsquo;s First Deep Field
            <LuArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default NewYearBand;
