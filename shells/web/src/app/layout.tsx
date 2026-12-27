/**
 * The root layout: the kit's stylesheet and tokens for every page, Italian,
 * and the theme. The tokens hold light and dark ([data-theme]); a script
 * that runs before the page is interactive picks the system's (next/script,
 * beforeInteractive: React itself never runs a <script> it renders), or
 * the one chosen on this device.
 */
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { preload } from "react-dom";
import "@lifeos/kit/styles/tokens.css";
import "@lifeos/kit/styles/kit.css";
import "./app.css";
import "./draw.css";

// The manifest (manifest.ts) and the icons (icon.svg, apple-icon.png) are
// linked by Next from their file names; iOS reads appleWebApp.
export const metadata: Metadata = {
  title: "lifeos",
  appleWebApp: { capable: true, title: "lifeos" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Edge to edge (his §241 (f), VIS-05): the page runs under the phone's transparent status
  // and gesture bars; the kit pads by env(safe-area-inset-*) where it meets them.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#111714" },
  ],
};

// The device's choice (Settings → Tema) if any, else the system's.
const THEME = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t==="light"||t==="dark"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"})()`;

// The four files every page draws (Barlow 400 and 600, Condensed 600 and 700), asked for with the
// page itself: found in the stylesheet only, they came last and the words were drawn twice.
const FONTS = [
  new URL("@lifeos/kit/styles/fonts/barlow-latin-400-normal.woff2", import.meta.url),
  new URL("@lifeos/kit/styles/fonts/barlow-latin-600-normal.woff2", import.meta.url),
  new URL(
    "@lifeos/kit/styles/fonts/barlow-condensed-latin-600-normal.woff2",
    import.meta.url,
  ),
  new URL(
    "@lifeos/kit/styles/fonts/barlow-condensed-latin-700-normal.woff2",
    import.meta.url,
  ),
].map(String);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  for (const url of FONTS)
    preload(url, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="it" suppressHydrationWarning>
      <body>
        <Script id="theme" strategy="beforeInteractive">
          {THEME}
        </Script>
        {children}
      </body>
    </html>
  );
}
