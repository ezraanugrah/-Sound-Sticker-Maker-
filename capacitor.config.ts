import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.soundstickermaker.app",
  appName: "Sound Sticker Maker",
  webDir: "out",
  android: {
    // The app ships its own pages; nothing is loaded from the network.
    allowMixedContent: false,
  },
};

export default config;
