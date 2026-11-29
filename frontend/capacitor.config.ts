import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'ma.bits.ishara',
  appName: 'Ishara',
  webDir: 'dist',
  server: {
    // http://localhost is still a secure context (camera and mic work) and lets the app
    // call the desktop server over plain http on the LAN.
    androidScheme: 'http',
    cleartext: true,
  },
  android: { allowMixedContent: true },
}

export default config
