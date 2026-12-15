import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages(https://<id>.github.io/<저장소>/)에 올릴 때는 VITE_BASE=/<저장소>/ 로 빌드
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE ?? './',
});
