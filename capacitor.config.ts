import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.remsfal.app',
  appName: 'REMSFAL',
  webDir: 'dist',
  server: {
    url: 'http://localhost:5173',
    cleartext: true,
  },
  ios: {
    // Inhalt unterhalb von Statusleiste/Dynamic Island beginnen lassen (Safe Area)
    contentInset: 'always',
  },
};

export default config;
