import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MeasurementProvider } from "./context/MeasurementContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Floor Plan Measurement Tool",
  description: "Measure distances and areas on floor plans",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <MeasurementProvider>{children}</MeasurementProvider>
      </body>
    </html>
  );
}
