import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Ne peut plus changer après la première publication sur les stores.
  appId: 'com.debierreflorian.larder',
  appName: 'Larder',
  webDir: 'dist',
  backgroundColor: '#eef3f0',
};

export default config;
