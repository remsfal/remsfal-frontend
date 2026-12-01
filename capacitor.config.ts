import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.remsfal.app',
  appName: 'REMSFAL',
  webDir: 'dist',
  server: {
    url: 'http://localhost:5173',/* 10.0.2.2 für Android-Emulator oder mit adb reverse tcp:5173 tcp:5173, bei iOS ist localhost
     ggf. für echtes Android/iOS die eigene RouterAddresse wählen */
    cleartext: true,
  },
  plugins: {PushNotifications: {presentationOptions: ['badge', 'sound', 'alert', 'banner', 'list'],},},
};

export default config;
