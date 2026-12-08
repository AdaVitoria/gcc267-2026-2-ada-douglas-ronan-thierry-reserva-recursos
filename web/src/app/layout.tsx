import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reserva+ | Sistema de Reserva de Recursos",
  description:
    "Sistema integrado de reserva de espaços e equipamentos institucionais.",
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}