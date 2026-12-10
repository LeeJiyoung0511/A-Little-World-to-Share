import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' → 어떤 정적 호스팅 경로(GitHub Pages 하위 경로 포함)에서도 동작
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: (id: string) => (id.includes('node_modules/three/') ? 'three' : id.includes('@react-three') ? 'r3f' : undefined),
      },
    },
  },
});
