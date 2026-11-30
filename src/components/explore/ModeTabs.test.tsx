// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ModeTabs from "./ModeTabs";

afterEach(cleanup);

describe("ModeTabs", () => {
  it("draws the page's own modes as buttons and the others as links, all named", () => {
    const onSwitch = vi.fn();
    render(
      <ModeTabs
        tabs={["story", "explore", "compare", "timeline"]}
        mode="story"
        links={{ compare: { href: "/a/?mode=compare", label: "Compare 2015 and 2025" }, timeline: { href: "/a/?mode=timeline" } }}
        onSwitch={onSwitch}
      />,
    );
    const story = screen.getByRole("button", { name: "Story", pressed: true });
    fireEvent.click(story);
    expect(onSwitch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Explore", pressed: false }));
    expect(onSwitch).toHaveBeenCalledExactlyOnceWith("explore");
    expect(screen.getByRole("link", { name: "Compare 2015 and 2025" }).getAttribute("href")).toBe("/a/?mode=compare");
    expect(screen.getByRole("link", { name: "Timeline" }).getAttribute("href")).toBe("/a/?mode=timeline");
  });
});
