import { getLatestPosts } from "@/lib/blog-feed";

export default async function Home() {
  const posts = await getLatestPosts();

  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <p className="font-mono text-sm text-muted">labs.aileverest</p>
      <h1 className="mt-4 font-display text-5xl font-semibold">En construcción</h1>
      <a
        href="#"
        className="mt-8 inline-block rounded-[10px] border-2 border-frame bg-accent px-5 py-3 font-bold text-[#0b0d0a] shadow-hard"
      >
        Reservar consultoría gratis →
      </a>

      {posts.length > 0 && (
        <section className="mt-24 border-t-2 border-frame pt-12">
          <p className="font-mono text-xs tracking-[0.18em] text-muted uppercase">Desde el blog</p>
          <h2 className="mt-2 font-display text-2xl font-semibold">Últimos artículos de AI Leverest</h2>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {posts.map((post) => (
              <a
                key={post.link}
                href={post.link}
                className="flex flex-col gap-2 rounded-[10px] border-2 border-frame bg-card p-5 shadow-hard transition-transform hover:-translate-y-0.5"
              >
                {post.date && (
                  <span className="font-mono text-[11px] tracking-[0.08em] text-muted uppercase">{post.date}</span>
                )}
                <span className="font-display text-base font-semibold leading-snug text-ink">{post.title}</span>
                {post.excerpt && <span className="text-sm leading-relaxed text-ink-2">{post.excerpt}</span>}
              </a>
            ))}
          </div>

          <a
            href="https://blog.aileverest.online/es/"
            className="mt-8 inline-flex items-center gap-2 font-mono text-sm font-medium underline-offset-4 hover:underline"
          >
            Ver todos los artículos →
          </a>
        </section>
      )}
    </main>
  );
}
