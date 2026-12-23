import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-auto';
import adapterStatic from '@sveltejs/adapter-static';

// Build mobile (Capacitor) memakai situs statis; build biasa (web/Vercel) tetap seperti semula.
const mobile = process.env.BUILD_TARGET === 'mobile';

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: mobile ? adapterStatic({ fallback: 'index.html' }) : adapter()
    }),
    tailwindcss()
  ]
});