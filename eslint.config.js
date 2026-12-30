import stylistic from "@stylistic/eslint-plugin";
import { defineConfig } from "eslint/config";
import tsdoc from "eslint-plugin-tsdoc";
import tseslint from "typescript-eslint";



export default defineConfig(
	{ ignores: ["dist", "coverage"] },
	{
		files: ["src/**/*.ts", "test/**/*.ts"],
		extends: [tseslint.configs.strict],
		plugins: { "@stylistic": stylistic, tsdoc },
		languageOptions: { parserOptions: { projectService: true } },
		rules: {
			"curly": "error",
			"eqeqeq": "error",
			"tsdoc/syntax": "error",

			"@typescript-eslint/consistent-type-imports": "error",
			"@typescript-eslint/explicit-function-return-type": ["error", { allowExpressions: true }],
			"@typescript-eslint/explicit-member-accessibility": "error",
			"@typescript-eslint/no-extraneous-class": "off",
			"@typescript-eslint/no-floating-promises": "error",
			"@typescript-eslint/no-inferrable-types": "off",

			"@stylistic/brace-style": ["error", "allman", { allowSingleLine: true }],
			"@stylistic/eol-last": "error",
			"@stylistic/indent": ["error", "tab", { SwitchCase: 1 }],
			"@stylistic/keyword-spacing": ["error", { overrides: Object.fromEntries(["if", "for", "while", "switch", "catch"].map(m => [m, { after: false }])) }],
			"@stylistic/linebreak-style": ["error", "windows"],
			"@stylistic/no-trailing-spaces": "error",
			"@stylistic/quotes": ["error", "double", { avoidEscape: true }],
			"@stylistic/semi": "error",
			"@stylistic/space-before-function-paren": ["error", { anonymous: "never", named: "never", asyncArrow: "always", catch: "never" }]
		}
	},
	{
		files: ["src/**/*.ts"],
		ignores: ["src/node/**"],
		rules: { "no-restricted-imports": ["error", { patterns: [{ group: ["node:*"], message: "Only src/node may use Node.js modules." }] }] }
	}
);
