import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
	globalIgnores(["coverage/", "packages/*/dist/"]), // the report of npm run code-coverage (issue #276), and the build of the packages (issue #313)
	{
		files: ["**/*.{js,mjs,cjs,ts,mts,cts}"],
		extends: [js.configs.recommended, tseslint.configs.recommended],
		//		plugins: { js },
		//		extends: ["js/recommended"],
		languageOptions: { globals: globals.browser },
		//		rules: {
		//			"prefer-const": "warn",
		//			"no-constant-binary-expression": "error",
		//		},
	},
	tseslint.configs.recommended,
])
