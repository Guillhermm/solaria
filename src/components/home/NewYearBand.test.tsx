// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { image } from "@/content/__fixtures__/content";
import NewYearBand from "./NewYearBand";

afterEach(cleanup);

describe("NewYearBand", () => {
  it("draws nothing without an image", () => {
    const { container } = render(<NewYearBand image={undefined} tileBaseUrl="/tiles" />);
    expect(container.firstChild).toBeNull();
  });

  it("is named by its heading and carries the validated copy", () => {
    render(<NewYearBand image={image()} tileBaseUrl="/tiles" />);
    const band = screen.getByRole("region", { name: "Five years since Webb’s launch" });
    expect(within(band).getByRole("heading", { level: 2 }).textContent).toBe("Five years since Webb’s launch");
    expect(within(band).getByText("Happy New Year")).toBeTruthy();
    expect(band.textContent).toContain(
      "Webb launched on 25 December 2021. In its first deep field you see galaxies whose light traveled for more than 4 billion years.",
    );
  });

  it("has one link, to the Journey, with a hidden arrow", () => {
    render(<NewYearBand image={image()} tileBaseUrl="/tiles" />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toBe("Explore Webb’s First Deep Field");
    expect(links[0].getAttribute("href")).toMatch(/^\/deep-field\/?$/);
    expect(links[0].querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the thumbnail as a lazy, decorative image", () => {
    const { container } = render(<NewYearBand image={image()} tileBaseUrl="/tiles" />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/tiles/demo/thumbnail.jpg");
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("loading")).toBe("lazy");
  });
});
