import "./globals.css";
import { Outfit } from "next/font/google";
import SiteChrome from "@/components/SiteChrome";
import ContextProvider from '@/components/ContextProvider'

const displayFont = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

export const metadata = {
  title: "Car Rantal Challage ",
  description: "",
};

export default function RootLayout({ children }) {
  return (
    <ContextProvider>
    <html lang="en" className={displayFont.variable}>
      <body >
        
        <SiteChrome>{children}</SiteChrome>
        
      </body>
    </html>
    </ContextProvider>
  );
}
