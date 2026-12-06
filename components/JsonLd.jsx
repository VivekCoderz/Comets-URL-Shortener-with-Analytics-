// Structured data for search engines (schema.org JSON-LD, built in lib/site.js).
// "<" is escaped so no text inside the data can close the <script> tag.
export default function JsonLd({ data }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
