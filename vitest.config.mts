import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { configDefaults, defineConfig } from "vitest/config"
import { playwright } from "@vitest/browser-playwright"

const root = fileURLToPath(new URL(".", import.meta.url))

export default defineConfig({
    resolve: {
        alias: [
            { find: /^client\//, replacement: resolve(root, "src/client") + "/" },
            { find: /^shared\//, replacement: resolve(root, "src/shared") + "/" },
        ],
    },
    oxc: {
        jsx: {
            development: false,
        },
    },
    optimizeDeps: {
        rolldownOptions: {
            transform: {
                jsx: {
                    development: false,
                },
            },
        },
    },
    test: {
        hideSkippedTests: true,
        globals: true,
        include: ["spec/unit/**/*.spec.ts", "spec/visual/**/*.spec.ts", "spec/ui/**/*.spec.ts"],
        setupFiles: ["spec/setup.ts"],
        exclude: [
            ...configDefaults.exclude,
            "spec/unit/math.spec.ts",
            "spec/unit/teletype-crdt.spec.ts",
            "spec/unit/paths/Path.spec.ts",
        ],
        browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
            viewport: {
                width: 1024,
                height: 768,
            },
        },
        reporters: [
            ['tree', { 
                summary: false,
                stdout: false,
            }]
        ]
    },
})
