import type { RefObject } from "react";
import styles from "./Light.module.css";

// "1.00×": the zoom against the fit, two decimals so a shallow range reads in steps.
export const capZoom = (z: number) => `${z.toFixed(2)}×`;

// The designer's layout: the scale in words, then why zoom stops early.
export const zoomScaleText = (scaleNote: string) => `${scaleNote}: zoom is shallow`;

// Text cut into runs of numbers (with their decimal point and degree sign) and the words between.
export const numberRuns = (text: string) =>
  text
    .split(/(\d+(?:[.,]\d+)*°?)/)
    .filter((t) => t !== "")
    .map((t) => ({ text: t, number: /^\d/.test(t) }));

// The phone sheet's line for the same facts.
export const sheetScaleText = (scaleNote: string) => `${scaleNote} · zoom is shallow`;

interface ZoomCapProps {
  zoomRef: RefObject<HTMLSpanElement | null>; // the viewer writes the zoom and its cap here every frame
  maxRef: RefObject<HTMLSpanElement | null>;
  atCap: boolean;
  scaleNote?: string; // the map scale in words, validated
}

// Above the zoom buttons: how far this map zooms, and why zoom-in stops there.
const ZoomCap = ({ zoomRef, maxRef, atCap, scaleNote }: ZoomCapProps) => (
  <div className={styles.cap} data-zoom-cap>
    <p className={styles.capReadout} data-testid="zoom-cap">
      Zoom <span ref={zoomRef} /> <span className={styles.capMax}>/ max <span ref={maxRef} /></span>
    </p>
    {scaleNote && (
      <p className={`${styles.capReadout} ${styles.capScale}`} data-testid="zoom-scale">
        {numberRuns(zoomScaleText(scaleNote)).map((run, i) =>
          run.number ? (
            <span key={i} className={styles.mono}>
              {run.text}
            </span>
          ) : (
            run.text
          ),
        )}
      </p>
    )}
    <p className={styles.capReached} role="status">
      {atCap ? "Map resolution reached" : ""}
    </p>
  </div>
);

export default ZoomCap;
