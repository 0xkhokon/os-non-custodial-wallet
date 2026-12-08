import type { CapacitorConfig } from "@capacitor/cli";

// Mobile app (Android/iOS) wrapping the same built web wallet in dist/.
// NOTE: appId is a placeholder reverse-domain id — change it before store
// submission if a domain is registered for the project/foundation.
const config: CapacitorConfig = {
  appId: "org.osnoncustodial.wallet",
  appName: "OS Non-custodial Wallet",
  webDir: "dist",
  server: { androidScheme: "https" },
  android: { allowMixedContent: false },
  ios: { contentInset: "always" },
};
export default config;
