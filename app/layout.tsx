import { Provider } from "./client";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/plus-jakarta-sans/index.css";

import "./style.css";
import "./crm.css";
import { headers } from "next/headers";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang={((await headers()).get("x-rs-language") || "en") + "-IN"}>
      <body>
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
