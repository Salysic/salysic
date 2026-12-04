import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>智护方舟 · SMART RESCUE</title>
        <meta name="description" content="智护方舟社区急救互助平台：长按呼救、就近调度、AED 导航与急救指导。青心守护，让每一次呼救都有人回应。" />
        <meta name="theme-color" content="#C8102E" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="智护方舟" />
        <link rel="manifest" href="./manifest.json" />
        <link rel="apple-touch-icon" href="./icon.png" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        <script dangerouslySetInnerHTML={{ __html: swRegister }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const responsiveBackground = `
html, body { background-color: #F5F6F8; }
body { overscroll-behavior-y: none; }
`;

const swRegister = `
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  });
}
`;
