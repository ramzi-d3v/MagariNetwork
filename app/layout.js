import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import ContextProvider from '@/components/ContextProvider'


export const metadata = {
  title: "Car Rantal Challage ",
  description: "",
};

export default function RootLayout({ children }) {
  return (
    <ContextProvider>
    <html lang="en">
      <body >
        
        <SiteChrome>{children}</SiteChrome>
        
      </body>
    </html>
    </ContextProvider>
  );
}
