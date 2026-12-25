import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const SERVICE_ROUTES = '^/(authorization|profiles|appointments|services|offices|documents)/api(?:/|$)';

export default defineConfig(({ mode }) =>
{
    const env = loadEnv(mode, process.cwd(), '');
    const gatewayUrl = env.MEDICALCENTER_GATEWAY_URL || 'http://127.0.0.1:5500';
    const proxy = {
        [SERVICE_ROUTES]: { target: gatewayUrl, changeOrigin: true },
        '/media/': {
            target: env.MEDICALCENTER_STORAGE_URL || 'http://127.0.0.1:9000',
            headers: { host: env.MEDICALCENTER_STORAGE_HOST || 'minio:9000' },
            rewrite: (path: string): string => path.replace(/^\/media/, ''),
        },
    };

    return {
        plugins: [react()],
        base: './',
        server: { proxy },
        preview: { proxy }
    };
});

