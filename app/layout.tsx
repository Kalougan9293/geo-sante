import type { Metadata } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./admin.css";

// Ce layout ne concerne que les pages de l'application (/admin).
// Le site public est servi en HTML statique depuis public/ et n'y passe jamais.
const inter = Inter({ subsets: ["latin"], variable: "--f-corps", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--f-titre", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s · GEO Santé admin" },
  robots: { index: false, follow: false, nocache: true },
  icons: { icon: "/img/logo-icone.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
