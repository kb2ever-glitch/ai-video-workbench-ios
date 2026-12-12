import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.workbench.aivideo',
  appName: 'AI视频工作台',
  webDir: 'dist',
  bundledWebRuntime: false,
  ios: {
    contentInset: 'always',
    allowsScrollViewBounce: false,
  },
};

export default config;
