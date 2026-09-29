import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Keep Cloudflare's production adapter explicit. Local Next.js development
// continues to use the standard App Router runtime.
export default defineCloudflareConfig();
