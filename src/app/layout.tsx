import type { Metadata } from "next";
import { Fraunces, Newsreader, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["500", "600", "700"] });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "labs.aileverest",
  description: "Agencia de IA B2B: estrategia, ingeniería y adopción de agentes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${fraunces.variable} ${newsreader.variable} ${jetbrains.variable} antialiased`}>
      <body>
        <header className="flex items-center justify-between border-b-2 border-frame px-6 py-4">
          <Link href="/" className="font-mono text-sm font-medium">
            labs.aileverest
          </Link>
          <nav>
            <a
              href="https://blog.aileverest.online/es/"
              className="font-mono text-sm text-ink-2 underline-offset-4 hover:underline"
            >
              Blog
            </a>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
