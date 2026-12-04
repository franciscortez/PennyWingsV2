import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Origin used for absolute social-card URLs in index.html; empty keeps them relative.
let siteUrl = "";

export default defineConfig({
  plugins: [
    {
      name: 'pennywings-site-url',
      configResolved(config) {
        siteUrl = String(config.env.VITE_SITE_URL ?? '').replace(/\/+$/, '');
      },
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => html.replaceAll('%VITE_SITE_URL%', siteUrl),
      },
    },
    {
      name: 'pennywings-offline-worker',
      apply: 'build',
      generateBundle() {
        const worker = readFileSync(path.resolve(__dirname, 'src/pwa/sw.js'), 'utf8');
        const fallback = readFileSync(path.resolve(__dirname, 'public/offline.html'), 'utf8');
        const version = createHash('sha256').update(worker + fallback).digest('hex').slice(0, 16);
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker.replace('__OFFLINE_VERSION__', version) });
      },
    },
    react(),
    // React Compiler memoizes components and hooks at build time, so props and
    // handlers keep their identity between renders without hand-written memo.
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    allowedHosts: process.env.VITE_ALLOWED_HOSTS
      ? process.env.VITE_ALLOWED_HOSTS.split(',').map((host) => host.trim()).filter(Boolean)
      : undefined,
  },
});
