/**
 * Capacitor Native Wrapper Configuration for S.R. Associates
 * Builds Android (APK / AAB via Android Studio) and iOS (IPA via Xcode)
 * from the exact same production `dist/` web bundle connected to the
 * shared Cloud SQL PostgreSQL & Express API backend.
 */
const config = {
  appId: 'in.srassociates.survey',
  appName: 'SR Associates',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#FFF9F2',
      androidSplashResourceName: 'splash',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#FFF9F2',
    },
    Keyboard: {
      resize: 'body',
      style: 'LIGHT',
    },
  },
  android: {
    backgroundColor: '#FFF9F2',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#FFF9F2',
    contentInset: 'automatic',
    scheme: 'SRAssociates',
  },
};

export default config;
