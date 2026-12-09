import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kilo.tracker',
  appName: 'Kilo',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
