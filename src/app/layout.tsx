import type { Metadata, Viewport } from "next";
import { Carlito, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import "./globals.css";
import "./presentation.css";
import "./plant-tour.css";

const carlito = Carlito({
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-carlito",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["500", "700"],
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const ibmPlex = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const shareTitle = "Compressed Biogas (CBG) Plants | Raj Process";
const shareDescription =
  "Explore the 3D CBG plant tour. Follow feedstock preparation, anaerobic digestion, gas upgrading and compression, and see how digestate becomes organic fertiliser.";
const shareImage = {
  url: "/images/raj-process-cbg-share.jpg",
  width: 1200,
  height: 630,
  alt: "Raj Process logo beside an aerial view of the Raj Clean Energy compressed biogas plant in Satara.",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://cbgprocess3d.vercel.app"),
  title: "CBG Plant Manufacturers in India – Turnkey EPC | Raj Process",
  description:
    "Turnkey compressed biogas (CBG) plant EPC in India: CSTR biodigestion, >98% methane purification, all regulatory approvals & O&M. Request a DPR or quote.",
  keywords: [
    "compressed biogas plant manufacturers in India",
    "turnkey CBG plant EPC India",
    "CBG plant approvals India",
    "GOBARdhan scheme CBG",
  ],
  robots: { index: true, follow: true },
  alternates: {
    canonical: "https://www.rajprocess.com/compressed-biogas-plant",
  },
  openGraph: {
    type: "website",
    title: shareTitle,
    description: shareDescription,
    url: "/",
    siteName: "Raj Process Equipments and Systems",
    images: [shareImage],
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description: shareDescription,
    images: [shareImage],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${carlito.variable} ${spaceGrotesk.variable} ${ibmPlex.variable}`}
    >
      <body>
        <Script id="gtm-init" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-K4LJLPFF');`}
        </Script>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-K4LJLPFF"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </body>
    </html>
  );
}
