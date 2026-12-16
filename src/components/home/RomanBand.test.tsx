// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Content } from "@/content/types";
import { carinaJourney, romanContent } from "@/roman/__fixtures__/roman";
import { romanRows } from "@/roman/roman";
import RomanBand from "./RomanBand";

afterEach(cleanup);

const inReview = { status: "in-review", date: null, notes: "" } as const;

const draw = (content: Content, isNew = false) => render(<RomanBand rows={romanRows(content)} tileBaseUrl="/tiles" isNew={isNew} />);

const cards = () => within(screen.getByRole("list")).getAllByRole("listitem");

describe("RomanBand", () => {
  it("draws nothing while no Roman Journey is live", () => {
    const { container } = draw(romanContent({ journeys: [carinaJourney({ validation: inReview })] }));
    expect(container.firstChild).toBeNull();
  });

  it("is headed Collections, names the telescope in full, and wears New only when told", () => {
    draw(romanContent());
    const band = screen.getByRole("region", { name: "Roman’s first images" });
    expect(within(band).getByText("Collections").textContent).toBe("Collections");
    expect(band.textContent).toContain("Six of the first images from NASA’s Nancy Grace Roman Space Telescope,");
    expect(band.textContent).toContain("one Journey for each.");
    expect(screen.queryByTestId("collection-new-tag")).toBeNull();
    cleanup();
    draw(romanContent(), true);
    expect(screen.getByTestId("collection-new-tag").textContent).toBe("New");
    expect(screen.getByTestId("collection-new-tag").parentElement!.textContent).toBe("CollectionsNew");
  });

  it("shows with a single live Journey, links to /roman and lists every target in order", () => {
    draw(romanContent());
    expect(screen.getByRole("region", { name: "Roman’s first images" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "See all of Roman’s first images" }).getAttribute("href")).toMatch(/^\/roman\/?$/);
    expect(cards().map((c) => within(c).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Carina Nebula Complex",
      "Orion Nebula",
      "Milky Way Core",
      "Large Magellanic Cloud Core",
      "Fornax A",
      "Abell 3128",
    ]);
  });

  it("gives a live card its Journey link, its image at true aspect and one Hubble square to scale", () => {
    draw(romanContent());
    const carina = cards()[0];
    expect(carina.dataset.status).toBe("live");
    expect(within(carina).getByRole("link", { name: /^Carina Nebula Complex/ }).getAttribute("href")).toMatch(/^\/carina\/?$/);
    expect(carina.querySelector("img")?.getAttribute("src")).toBe("/tiles/carina-roman-2026/thumbnail.jpg");
    // 45 680 × 28 406 is wider than the 16:10 frame, so the image takes the frame's width.
    const thumb = carina.querySelector("img")!.parentElement!;
    expect(thumb.style.width).toBe("100%");
    expect(thumb.style.aspectRatio).toBe("45680 / 28406");
    const square = within(carina).getByTestId("hubble-square");
    expect(parseFloat(square.style.width)).toBeCloseTo((1836.36 / 45680) * 100, 2);
    expect(carina.textContent).toContain("≈ 357 Hubble frames");
    expect(carina.textContent).not.toContain("black edges");
  });

  it("keeps planned cards to the title and a Planned mark: no image, number or action", () => {
    draw(romanContent());
    for (const card of cards().slice(1)) {
      expect(card.dataset.status).toBe("planned");
      expect(within(card).getByText("Planned")).toBeTruthy();
      expect(within(card).queryByRole("link")).toBeNull();
      expect(card.querySelector("img")).toBeNull();
      expect(card.textContent).toBe(`${within(card).getByRole("heading", { level: 3 }).textContent}Planned`);
    }
  });
});
