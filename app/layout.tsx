import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import "./globals.css"
import ProductAppearance from "@/components/ProductAppearance"
import { Toaster } from 'sonner'

const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--turnly-font",
})

export const metadata: Metadata = {
  title: "Turnly | Reservas y gestión para tu negocio",
  description: "Agenda, reservas, clientes y cobros en un solo lugar.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>📅</text></svg>",
  },
  manifest: "/manifest.json",
}

export const viewport: Viewport = {
  themeColor: "#020617",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${inter.className} ${inter.variable} bg-[#020617] text-white min-h-screen selection:bg-emerald-500/30`}>
        <ProductAppearance>{children}</ProductAppearance>
        <Toaster theme="dark" position="top-center" richColors toastOptions={{ style: { borderRadius: '1rem', border: '1px solid rgba(255,255,255,0.1)' } }} />
      </body>
    </html>
  )
}
