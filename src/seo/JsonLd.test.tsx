import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import JsonLd from "./JsonLd";
import { serializeJsonLd } from "./seo";

describe("JsonLd", () => {
  it("writes the serialized JSON verbatim, with no entity escaping and no way out of the script", () => {
    const data = { name: `Quotes " and & and </script><img src=x onerror=alert(1)>` };
    const html = renderToStaticMarkup(<JsonLd data={data} />);
    expect(html).toBe(`<script type="application/ld+json">${serializeJsonLd(data)}</script>`);
    const body = html.slice(html.indexOf(">") + 1, html.lastIndexOf("</script>"));
    expect(body).not.toContain("<");
    expect(JSON.parse(body)).toEqual(data);
  });
});
