"use client";

import { useEffect, useId, useRef } from "react";
import { LuX } from "react-icons/lu";
import styles from "./Compare.module.css";

interface CreditRowProps {
  credits: { label?: string; credit: string }[];
  onFullCredit?: () => void;
}

// Each credit on one line, cut with an ellipsis, and "Full credit" one tap away: About for a
// single image; for a pair (labeled credits) a popover with both in full, since About shows one
// image. A native popover: Esc and a click outside close it, and focus returns to the button.
const CreditRow = ({ credits, onFullCredit }: CreditRowProps) => {
  const id = useId();
  const pair = credits.some((c) => c.label);
  const noteRef = useRef<HTMLDivElement>(null);

  // Taller than its room it scrolls, with a fade at the bottom edge until the end.
  useEffect(() => {
    const note = noteRef.current;
    if (!note) return;
    const check = () => note.toggleAttribute("data-more", note.scrollTop + note.clientHeight < note.scrollHeight - 1);
    note.addEventListener("toggle", check);
    note.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      note.removeEventListener("toggle", check);
      note.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [pair]);

  return (
    <div className={styles.creditRow}>
      <ul className={styles.credits} aria-label="Credits" data-credit>
        {credits.map((c) => (
          <li key={`${c.label ?? ""}${c.credit}`} title={c.label ? `${c.label} ${c.credit}` : c.credit}>
            {c.label && <span className={styles.creditLabel}>{c.label}</span>} {c.credit}
          </li>
        ))}
      </ul>
      {pair ? (
        <>
          <button type="button" className={styles.textButton} popoverTarget={id} aria-haspopup="dialog" data-testid="full-credit">
            Full credit
          </button>
          <div ref={noteRef} id={id} popover="auto" role="dialog" aria-labelledby={`${id}-title`} className={`${styles.note} ${styles.creditNote} ${styles.glass}`} data-testid="credit-note">
            <div className={styles.noteHead}>
              <h2 id={`${id}-title`} className={styles.noteTitle}>
                Credits
              </h2>
              <button type="button" className={styles.close} popoverTarget={id} popoverTargetAction="hide" aria-label="Close">
                <LuX aria-hidden />
              </button>
            </div>
            {credits.map((c) => (
              <p key={`${c.label ?? ""}${c.credit}`} className={styles.noteText}>
                {c.label && <span className={styles.creditLabel}>{c.label}</span>} {c.credit}
              </p>
            ))}
          </div>
        </>
      ) : (
        onFullCredit && (
          <button type="button" className={styles.textButton} onClick={onFullCredit} data-testid="full-credit">
            Full credit
          </button>
        )
      )}
    </div>
  );
};

export default CreditRow;
