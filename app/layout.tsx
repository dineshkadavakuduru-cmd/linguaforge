import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { LearnerProvider } from "@/components/providers/LearnerProvider";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { PwaRegister } from "@/components/providers/PwaRegister";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["WONK", "opsz"],
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LinguaForge — learn a language like you mean it",
    template: "%s · LinguaForge",
  },
  description:
    "A free language school in your browser. Retrieval practice, spaced repetition, and a calm lesson player for Spanish, Japanese, French, and German. No paywall, no hearts, no ads.",
  applicationName: "LinguaForge",
  keywords: ["language learning", "free language app", "spaced repetition", "Spanish", "Japanese", "French", "German", "Duolingo alternative"],
  authors: [{ name: "LinguaForge" }],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "LinguaForge",
    title: "LinguaForge — learn a language like you mean it",
    description: "Retrieval practice, spaced repetition, and a calm lesson player. Free forever, no ads.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "LinguaForge — a live language exercise on paper" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "LinguaForge — learn a language like you mean it",
    description: "Retrieval practice, spaced repetition, and a calm lesson player. Free forever.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "any" }],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "LinguaForge" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1e8" },
    { media: "(prefers-color-scheme: dark)", color: "#141610" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `(function(){try{var t=localStorage.getItem('theme')||'light';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.add(d?'dark':'light');}catch(e){document.documentElement.classList.add('light');}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-sm focus:bg-accent focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-accent-ink">
          Skip to content
        </a>
        <AuthProvider>
          <LearnerProvider>
            <ThemeProvider>
              <MotionProvider>{children}</MotionProvider>
            </ThemeProvider>
          </LearnerProvider>
        </AuthProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
