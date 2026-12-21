import "./globals.css";
export const metadata = {
  title: "Aurevia | AI Enhanced Smart Transit Monitoring System",
  description:
    "AI Enhanced Smart Transit Monitoring System. Explore passenger flow, station forecasts and APSRTC departures.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
