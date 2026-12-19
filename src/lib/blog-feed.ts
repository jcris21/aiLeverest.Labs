import { cacheLife } from "next/cache";

export type BlogPost = {
  title: string;
  link: string;
  date: string;
  excerpt: string;
};

const MAX_POSTS = 3;

function extractTag(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
}

function decodeEntitiesOnce(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, "\u2019")
    .replace(/&lsquo;/g, "\u2018")
    .replace(/&rdquo;/g, "\u201d")
    .replace(/&ldquo;/g, "\u201c")
    .replace(/&ndash;/g, "\u2013")
    .replace(/&mdash;/g, "\u2014")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function stripHtml(raw: string): string {
  let s = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  s = s.replace(/<[^>]+>/g, " ");
  // The feed's description is HTML-escaped once, then the whole item is
  // serialized into XML (escaping again), so it needs decoding twice.
  s = decodeEntitiesOnce(s);
  s = decodeEntitiesOnce(s);
  return s.replace(/\s+/g, " ").trim();
}

function formatDate(pubDate: string, locale: string): string {
  try {
    const d = new Date(pubDate);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return "";
  }
}

export async function getLatestPosts(lang: "es" | "en"): Promise<BlogPost[]> {
  "use cache";
  cacheLife("hours");

  const feedUrl = `https://blog.aileverest.online/${lang}/index.xml`;
  const locale = lang === "en" ? "en-US" : "es-ES";

  try {
    const res = await fetch(feedUrl);
    if (!res.ok) return [];
    const xml = await res.text();
    const itemBlocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

    return itemBlocks.slice(0, MAX_POSTS).map((block) => {
      const title = decodeEntitiesOnce(extractTag(block, "title"));
      const link = extractTag(block, "link") || `https://blog.aileverest.online/${lang}/`;
      const pubDate = extractTag(block, "pubDate");
      const description = extractTag(block, "description");
      const excerptRaw = stripHtml(description);
      const excerpt = excerptRaw.length > 150 ? excerptRaw.slice(0, 150).trim() + "…" : excerptRaw;

      return { title, link, date: formatDate(pubDate, locale), excerpt };
    });
  } catch {
    return [];
  }
}
