import type { Metadata, Viewport } from "next";
import { Antonio, Hanken_Grotesk } from "next/font/google";
import { cookies } from "next/headers";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { THEME_COOKIE, parseThemePreference, themeAttribute } from "@/lib/theme";
import "./globals.css";

// Substitutas gratuitas das fontes da marca (manual MKT-638): Antonio no lugar da
// Snug Sharp (títulos) e Hanken Grotesk no lugar da Parry Grotesque (texto).
// Com os arquivos oficiais, trocar por next/font/local mantendo as mesmas variáveis.
const displayFont = Antonio({
  variable: "--font-antonio",
  subsets: ["latin"],
  weight: ["300", "700"],
});

const textFont = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  weight: ["400", "500", "600", "800"],
});

export const metadata: Metadata = {
  title: "App de Promotores Fiu Fiu",
  description: "Aplicativo de apoio para cadastro e acompanhamento de visitas de promotores.",
  applicationName: "App de Promotores Fiu Fiu",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Fiu Fiu",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  // Mesmo fundo dos temas claro e escuro (app/globals.css, --ff-bg).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAEEE2" },
    { media: "(prefers-color-scheme: dark)", color: "#1B1125" },
  ],
  // Permite usar env(safe-area-inset-*) na barra de navegação inferior.
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themePreference = parseThemePreference((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html
      lang="pt-BR"
      data-theme={themeAttribute(themePreference)}
      className={`${displayFont.variable} ${textFont.variable}`}
    >
      <body className="antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
