import type { MouseEvent } from "react";
import type { IconType } from "react-icons";
import { LuAudioWaveform, LuBookOpen, LuCalendarRange, LuColumns2, LuCompass } from "react-icons/lu";
import type { Mode } from "@/viewer/url";
import styles from "./Explore.module.css";

const TABS: Record<Mode, { name: string; Icon: IconType }> = {
  story: { name: "Story", Icon: LuBookOpen },
  explore: { name: "Explore", Icon: LuCompass },
  compare: { name: "Compare", Icon: LuColumns2 },
  light: { name: "Light", Icon: LuAudioWaveform },
  timeline: { name: "Timeline", Icon: LuCalendarRange },
};

// A mode on another page. The href serves a copied link; onFollow may replace it on the way out.
export interface ModeLink {
  href: string;
  label?: string;
  onFollow?: (e: MouseEvent<HTMLAnchorElement>) => void;
}

interface ModeTabsProps {
  tabs: readonly Mode[];
  mode: Mode;
  links: Partial<Record<Mode, ModeLink>>;
  onSwitch: (mode: Mode) => void;
}

const ModeTabs = ({ tabs, mode, links, onSwitch }: ModeTabsProps) => (
  <div className={styles.modes} role="group" aria-label="Mode">
    {tabs.map((m) => {
      const { name, Icon } = TABS[m];
      const link = links[m];
      const face = (
        <>
          <Icon aria-hidden />
          {name}
        </>
      );
      return link ? (
        <a key={m} data-mode-link={m} href={link.href} aria-label={link.label} onClick={link.onFollow}>
          {face}
        </a>
      ) : (
        <button key={m} type="button" aria-pressed={m === mode} onClick={m === mode ? undefined : () => onSwitch(m)}>
          {face}
        </button>
      );
    })}
  </div>
);

export default ModeTabs;
