import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { PropsWithChildren } from "react";

const THEME_COLOR = "#17213A";

const rootStyle = `
html, body { height: 100%; margin: 0; padding: 0; background-color: ${THEME_COLOR}; }
body { overflow: hidden; overscroll-behavior: none; }
#root { display: flex; height: 100%; flex: 1 1 100%; }
`;

const swRegisterScript = `
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
  });
}
`;

/**
 * Custom HTML shell for the web/PWA build (Expo Router static output).
 * Adds installable-app metadata (manifest, icons, theme color) and, in production
 * builds only, registers the offline service worker.
 *
 * `headNodes` / `bodyNodes` carry the Metro bundle scripts injected by Expo Router;
 * they must stay in the document or the app renders the server HTML but never hydrates.
 */
export default function Root({ children }: PropsWithChildren) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html lang="th" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1"
        />
        <title>BEE BIO-DATA 2.0 | สำรวจความหลากหลายของผึ้งและแมลงผสมเกสร</title>
        <meta
          name="description"
          content="ระบบสำรวจและเก็บข้อมูลผึ้ง แมลงผสมเกสร และพืชอาศัย แบบออฟไลน์ พร้อม GPS ภาพถ่าย ค้นหาด้วยภาพ และแผนที่จุดสำรวจ"
        />
        <meta name="theme-color" content={THEME_COLOR} />
        <meta name="color-scheme" content="light" />

        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/icons/icon-192.png" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />

        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="BEE BIO-DATA" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="application-name" content="BEE BIO-DATA 2.0" />

        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: rootStyle }} />
        {process.env.NODE_ENV === "production" ? (
          <script dangerouslySetInnerHTML={{ __html: swRegisterScript }} />
        ) : null}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
