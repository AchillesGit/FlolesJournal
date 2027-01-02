import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { isPublicKey } from './src/public-config';
import publicClientConfig from './public-client-config.json';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const key =
    env.VITE_SUPABASE_PUBLISHABLE_KEY || publicClientConfig.publishableKey;
  if (key && !key.includes('YOUR_') && !isPublicKey(key))
    throw Error(
      'Nur einen öffentlichen Publishable-/Anon-Key verwenden. Build gestoppt.',
    );
  return {
    plugins: [react()],
    base: process.env.APP_BASE_PATH || './',
    build: { outDir: 'dist' },
    // Pre-bundling would break the encoder's relative .wasm URL in development.
    optimizeDeps: { exclude: ['@jsquash/webp'] },
  };
});
