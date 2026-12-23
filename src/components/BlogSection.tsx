import type { BlogPost } from "@/lib/blog-feed";

const COPY = {
  es: {
    eyebrow: "Desde el blog",
    heading: "Últimos artículos de AI Leverest",
    lead: "Ideas sobre agentes de IA, arquitectura y adopción, directo del blog.",
    cta: "Ver todos los artículos →",
    blogUrl: "https://blog.aileverest.online/es/",
  },
  en: {
    eyebrow: "From the blog",
    heading: "Latest posts from AI Leverest",
    lead: "Notes on AI agents, architecture and adoption, straight from the blog.",
    cta: "See all posts →",
    blogUrl: "https://blog.aileverest.online/en/",
  },
};

export default function BlogSection({ posts, lang }: { posts: BlogPost[]; lang: "es" | "en" }) {
  if (!posts.length) return null;
  const t = COPY[lang];

  return (
    <div style={{ background: "#FFF6E6", borderTop: "1px solid #D9D2C3" }}>
      <div
        style={{
          padding: "clamp(56px, 8vw, 112px) clamp(20px, 4vw, 48px)",
          maxWidth: "1244px",
          width: "100%",
          boxSizing: "border-box",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "40px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "760px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace",
              fontSize: "12px",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#6B675F",
            }}
          >
            <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span>
            <span>{t.eyebrow}</span>
          </div>
          <h2
            style={{
              margin: 0,
              fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif",
              fontWeight: 600,
              fontSize: "clamp(32px, 4.5vw, 56px)",
              lineHeight: 1.08,
              letterSpacing: "-0.025em",
              textWrap: "balance",
            }}
          >
            {t.heading}
          </h2>
          <p style={{ margin: 0, fontSize: "19px", lineHeight: 1.5, color: "#4A4845" }}>{t.lead}</p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "24px",
          }}
        >
          {posts.map((post) => (
            <a
              key={post.link}
              href={post.link}
              className="stcard"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                border: "1px solid #D9D2C3",
                borderRadius: "4px",
                padding: "28px",
                backgroundColor: "#FEF7E5",
                color: "inherit",
                textDecoration: "none",
              }}
            >
              {post.date && (
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace",
                    fontSize: "11px",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#6B675F",
                  }}
                >
                  {post.date}
                </span>
              )}
              <span
                style={{
                  fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif",
                  fontWeight: 500,
                  fontSize: "22px",
                  lineHeight: 1.25,
                  letterSpacing: "-0.01em",
                  color: "#1A1A1A",
                }}
              >
                {post.title}
              </span>
              {post.excerpt && (
                <span style={{ fontSize: "15px", lineHeight: 1.5, color: "#4A4845" }}>{post.excerpt}</span>
              )}
            </a>
          ))}
        </div>

        <a
          className="wbtn2"
          href={t.blogUrl}
          style={{
            alignSelf: "flex-start",
            fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace",
            fontSize: "13.5px",
            color: "#1A1A1A",
            textDecoration: "underline",
            textUnderlineOffset: "5px",
          }}
        >
          {t.cta}
        </a>
      </div>
    </div>
  );
}
