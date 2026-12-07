import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "uz.qarzai.app",
  appName: "Qarz AI",
  webDir: "capacitor-web",
  server: {
    url: "https://qarz-ai.vercel.app",
    cleartext: false,
    androidScheme: "https",
    allowNavigation: ["qarz-ai.vercel.app"],
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
