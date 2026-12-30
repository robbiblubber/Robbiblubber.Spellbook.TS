import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";



// Windows always has Edge, so no other browser has to be installed there.
const launchOptions: { channel?: string } = ((process.platform === "win32") ? { channel: "msedge" } : {});


export default defineConfig({
	test: {
		include: ["test/**/*.test.ts"],
		exclude: ["test/node/**"],
		browser: {
			enabled: true,
			headless: true,
			screenshotFailures: false,
			provider: playwright({ launchOptions }),
			instances: [{ browser: "chromium" }]
		}
	}
});
