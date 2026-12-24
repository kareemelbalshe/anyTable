import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import dts from "vite-plugin-dts";
import { resolve, dirname } from "path";
import { readdirSync, readFileSync, writeFileSync, existsSync, copyFileSync } from "fs";

/**
 * Rewrites extensionless relative imports/exports in emitted .d.ts files
 * so they resolve cleanly under TypeScript `node16` and `nodenext`.
 */
function fixDtsRelativeExtensions(dir: string) {
  if (!existsSync(dir)) return;

  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      fixDtsRelativeExtensions(fullPath);
    } else if (entry.name.endsWith(".d.ts")) {
      const content = readFileSync(fullPath, "utf8");
      const fileDir = dirname(fullPath);

      const updated = content.replace(
        /((?:from|import)\s*\(?\s*['"])(\.[^'"]+)(['"]\)?)/g,
        (full, prefix, specifier, suffix) => {
          if (/\.(?:js|mjs|cjs|json|css)$/i.test(specifier)) {
            return full;
          }
          const targetBase = resolve(fileDir, specifier);
          if (existsSync(`${targetBase}.d.ts`)) {
            return `${prefix}${specifier}.js${suffix}`;
          }
          if (existsSync(resolve(targetBase, "index.d.ts"))) {
            return `${prefix}${specifier}/index.js${suffix}`;
          }
          return full;
        }
      );

      if (updated !== content) {
        writeFileSync(fullPath, updated, "utf8");
      }
    }
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isDemo = mode === "demo";
  const isLibrary = !isDemo && (mode === "production" || process.env.BUILD_MODE === "lib");

  return {
    base: isDemo ? "/anyTable/" : "/",
    publicDir: isDemo ? "public" : false,
    plugins: [
      tailwindcss(),
      react({
        jsxRuntime: isLibrary ? "classic" : "automatic",
      }),
      ...(isLibrary
        ? [
            dts({
              tsconfigPath: "./tsconfig.build.json",
              outDir: "dist",
              afterBuild: () => {
                const distDir = resolve(__dirname, "dist");
                fixDtsRelativeExtensions(distDir);
                const indexDts = resolve(distDir, "index.d.ts");
                const indexDcts = resolve(distDir, "index.d.cts");
                if (existsSync(indexDts)) {
                  copyFileSync(indexDts, indexDcts);
                }
              },
            }),
          ]
        : []),
    ],
    build: {
      outDir: isDemo ? "dist-demo" : "dist",
      lib: isLibrary
        ? {
            entry: resolve(__dirname, "src/index.ts"),
            name: "AnyTable",
            formats: ["es", "cjs"],
            fileName: (format) => `index.${format === "es" ? "js" : "cjs"}`,
            cssFileName: "style",
          }
        : undefined,
      rollupOptions: isLibrary
        ? {
            external: ["react", "react-dom", "react/jsx-runtime"],
            output: {
              exports: "named",
              globals: {
                react: "React",
                "react-dom": "ReactDOM",
                "react/jsx-runtime": "jsxRuntime",
              },
              assetFileNames: (assetInfo) => {
                if (assetInfo.name === "style.css") return "style.css";
                return assetInfo.name || "asset";
              },
            },
          }
        : undefined,
      sourcemap: true,
      emptyOutDir: true,
    },
    test: {
      globals: true,
      environment: "jsdom",
      setupFiles: "./src/tests/setup.ts",
    },
  };
});
