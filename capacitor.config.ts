import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.crestline.climb',
  appName: 'Crestline Climb',
  webDir: 'dist',
  android: {
    backgroundColor: '#020617',
    allowMixedContent: false,
  },
};

export default config;
