import type { Metadata, Viewport } from "next";
import { Caveat, IBM_Plex_Mono, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ variable: "--font-sans", subsets: ["latin"] });
const caveat = Caveat({ variable: "--font-script", subsets: ["latin"], weight: ["600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Raio-x de presença digital · Remy",
  description: "Veja como seu restaurante aparece no Google e o que fazer primeiro para atrair clientes novos.",
};

// viewport-fit=cover libera env(safe-area-inset-*) para a barra de navegação presa embaixo no celular.
// themeColor = cor do topo da página (papel), para a barra de status do navegador combinar.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#faf9f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${manrope.variable} ${plexMono.variable} ${caveat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
