import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.carworth',
  appName: 'CarWorth',
  webDir: 'dist',
  server: {
    url: 'https://bc62675f-5365-4657-959d-4ebdf9ca3a3e.lovableproject.com?forceHideBadge=true',
    cleartext: true,
  },
};

export default config;
