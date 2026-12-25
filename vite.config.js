import {defineConfig} from 'vite'
export default defineConfig({base:'./',build:{target:'safari15.4',rollupOptions:{output:{manualChunks:{engine:['three']}}}}})
