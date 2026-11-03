import sanitizeHtmlLib from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "a",
  "span",
  "div",
];

/** Strip scripts/events; keep basic rich-text for CMS/product copy. */
export function sanitizeHtml(dirty: string): string {
  if (!dirty) return "";
  return sanitizeHtmlLib(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "name", "target", "rel"],
      span: ["class"],
      div: ["class"],
      p: ["class"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      a: sanitizeHtmlLib.simpleTransform("a", {
        rel: "noopener noreferrer",
      }),
    },
  });
}

/** Competitor paste → Gaanabajana (covers Bajaao / Baajao / Bajao). */
export function rebrandPastedCopy(text: string): string {
  if (!text) return text;
  return text
    .replace(/Bajaao['’]s/gi, "Gaanabajana's")
    .replace(/Baajao['’]s/gi, "Gaanabajana's")
    .replace(/\bBajao['’]s\b/gi, "Gaanabajana's")
    .replace(/Bajaao/gi, "Gaanabajana")
    .replace(/Baajao/gi, "Gaanabajana")
    .replace(/\bBajao\b/gi, "Gaanabajana");
}

type ProductCopy = {
  description?: string;
  shortDescription?: string;
  seoTitle?: string;
  seoDescription?: string;
  specs?: { label: string; value: string }[];
};

export function rebrandProductCopy<T extends ProductCopy>(body: T): T {
  const next = { ...body };
  if (typeof next.description === "string") {
    next.description = sanitizeHtml(rebrandPastedCopy(next.description));
  }
  if (typeof next.shortDescription === "string") {
    next.shortDescription = rebrandPastedCopy(next.shortDescription);
  }
  if (typeof next.seoTitle === "string") {
    next.seoTitle = rebrandPastedCopy(next.seoTitle);
  }
  if (typeof next.seoDescription === "string") {
    next.seoDescription = rebrandPastedCopy(next.seoDescription);
  }
  if (Array.isArray(next.specs)) {
    next.specs = next.specs.map((s) => ({
      ...s,
      label: rebrandPastedCopy(s.label),
      value: rebrandPastedCopy(s.value),
    }));
  }
  return next;
}
