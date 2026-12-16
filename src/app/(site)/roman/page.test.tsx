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
    expect(list[0].textContent).toContain("≈ 380 Hubble frames");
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
});
