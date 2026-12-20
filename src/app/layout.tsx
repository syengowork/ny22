import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { SmoothScroll } from "@/components/layout/smooth-scroll";
import { SiteNavigation } from "@/components/layout/site-navigation";
import { SiteFooter } from "@/components/sections/site-footer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-ny-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-ny-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  title: "NAIROBI YETU — Heavyweight Streetwear",
  description:
    "Nairobi Yetu. Heavyweight boxy streetwear, Nairobi Edition capsules, 047 Jerseys, and interactive 3D showroom.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0a0c",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("ny-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <a href="#main-content" className="ny-skip">
          Skip to content
        </a>
        <SmoothScroll />
        <SiteNavigation />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}