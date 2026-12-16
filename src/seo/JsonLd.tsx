import { serializeJsonLd } from "./seo";

// React 19 writes a string child of <script> as is (it only breaks up a literal "<script" or
// "</script"), and serializeJsonLd leaves no "<" in it, so no dangerouslySetInnerHTML is needed.
const JsonLd = ({ data }: { data: Record<string, unknown> }) => (
  <script type="application/ld+json">{serializeJsonLd(data)}</script>
);

export default JsonLd;
