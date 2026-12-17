// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Content } from "@/content/types";
import { carinaJourney, romanContent } from "@/roman/__fixtures__/roman";

const state = vi.hoisted(() => ({ content: undefined as unknown as Content }));
vi.mock("@/content/load", () => ({ getContent: () => state.content }));

// The page reads the content at import for its metadata.
state.content = romanContent();
const { default: Roman, metadata } = await import("./page");

afterEach(cleanup);

const show = (content: Content) => {
  state.content = content;
  return render(<Roman />);
};

const rows = () => within(screen.getByRole("list")).getAllByRole("listitem");

describe("/roman", () => {
  it("names the page, its release date and what the squares compare", () => {
    show(romanContent());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Roman’s first images");
    expect(screen.getByText("2026-12-07").getAttribute("datetime")).toBe("2026-12-07");
    expect(screen.getByText(/It compares sky area only: not detail, not sharpness, not color\./)).toBeTruthy();
    expect(screen.getByText(/^Six of the first images from NASA’s Nancy Grace Roman Space Telescope, .* one Journey for each\./)).toBeTruthy();
    expect(screen.getByText("Collections")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "The six journeys" })).toBeTruthy();
    expect(screen.getByText("Name", { selector: "span" })).toBeTruthy();
    expect(metadata.title).toBe("Roman’s first images | Solaria");
    expect(metadata.alternates?.canonical).toBe("https://solaria.zenus.systems/roman/");
  });

  it("lists the six images, Carina live with its Journey link and the rest planned without numbers", () => {
    show(romanContent());
    const list = rows();
    expect(list.map((r) => within(r).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Carina Nebula Complex",
      "Orion Nebula",
      "Milky Way Core",
      "Large Magellanic Cloud Core",
      "Fornax A",
      "Abell 3128",
    ]);
    expect(within(list[0]).getByRole("link", { name: "Begin the Carina Nebula Complex Journey" }).getAttribute("href")).toMatch(/^\/carina\/?$/); // next.config's trailing slash is not loaded here
    expect(list[0].textContent).toContain("≈ 357 Hubble frames");
    expect(list[0].textContent).toContain("45\u202f680 × 28\u202f406 px");
    for (const row of list.slice(1)) {
      expect(row.dataset.status).toBe("planned");
      expect(within(row).getByText("Planned")).toBeTruthy();
      expect(within(row).queryByRole("link")).toBeNull();
      expect(row.textContent).not.toMatch(/Hubble frames|×| px|released/);
    }
    expect(screen.getByText("1 of 6 live")).toBeTruthy();
  });

  it("grids the hero into Hubble cells and credits the source record", () => {
    const { container } = show(romanContent());
    const grid = screen.getByTestId("hubble-grid");
    expect(grid.getAttribute("viewBox")).toBe("0 0 45680 28406");
    expect(grid.querySelectorAll("line")).toHaveLength(24 + 15);
    expect(grid.querySelector("line")?.getAttribute("x1")).toBe(String(202 / 0.11));
    expect(screen.getByRole("img", { name: /grid of squares, each the sky area of one Hubble ACS frame/ }).getAttribute("src")).toBe(
      "/tiles/carina-roman-2026/preview.jpg",
    );
    expect(container.querySelector("[data-credit]")?.textContent).toBe("Image: NASA, STScI, Caltech/IPAC");
    // A wide band of 6.5 frame rows across the middle; the count still names the whole image.
    const band = screen.getByTestId("hero-band");
    const [w, h] = band.style.aspectRatio.split("/").map(Number);
    expect(w).toBe(45680);
    expect(h).toBeCloseTo(6.5 * (202 / 0.11), 0);
    expect(Number(band.style.getPropertyValue("--band"))).toBeCloseTo(45680 / (6.5 * (202 / 0.11)), 6);
    expect(screen.getByText("Carina Nebula Complex · middle band shown")).toBeTruthy();
    expect(screen.getByText(/frames of sky area in the whole image$/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("black edges)");
    expect(screen.getByRole("link", { name: "Begin the Carina Journey" }).getAttribute("href")).toMatch(/^\/carina\/?$/);
  });

  it("keeps Carina planned while its Journey waits for review, with no Begin link anywhere", () => {
    show(romanContent({ journeys: [carinaJourney({ validation: { status: "in-review", date: null, notes: "" } })] }));
    expect(rows()[0].dataset.status).toBe("planned");
    expect(screen.queryByRole("link", { name: /Begin/ })).toBeNull();
    expect(screen.getByText("0 of 6 live")).toBeTruthy();
  });

  it("drops the hero and every number when there is no Carina image yet", () => {
    show(romanContent({ images: [], journeys: [] }));
    expect(screen.queryByTestId("hubble-grid")).toBeNull();
    expect(rows().every((r) => r.dataset.status === "planned")).toBe(true);
    expect(screen.queryByText(/Hubble frames|area ÷/)).toBeNull();
    expect(screen.getAllByText("No image yet")).toHaveLength(6);
  });

  it("carries one CollectionPage listing only the live Journeys", () => {
    const { container } = show(romanContent());
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    const data = JSON.parse(scripts[0].textContent!);
    expect(data["@type"]).toBe("CollectionPage");
    expect(data.url).toBe("https://solaria.zenus.systems/roman/");
    expect(data.mainEntity.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, url: "https://solaria.zenus.systems/carina/", name: "Carina Nebula Complex" },
    ]);
  });
});
