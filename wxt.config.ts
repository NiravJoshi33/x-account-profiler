import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "X Account Profiler",
    description:
      "Analyze X/Twitter profiles: engagement metrics, posting frequency, and list classification.",
    permissions: ["activeTab", "storage"],
    host_permissions: ["https://openrouter.ai/*"],
  },
  outDir: "dist/",
});
