import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import type { DdnElement } from "../../src/index.js";
import { AESGCM, CryptoError, Ddn } from "../../src/index.js";
import { DdnFile } from "../../src/node/index.js";



describe("DdnFile", () =>
{
	let dir: string;


	beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "ddn-tests-")); });

	afterEach(() => { fs.rmSync(dir, { recursive: true }); });



	describe.each([
		{
			name: "synchronous",
			open: async (...p: Parameters<typeof DdnFile.open>) : Promise<DdnElement> => DdnFile.open(...p),
			save: async (...p: Parameters<typeof DdnFile.save>) : Promise<void> => { DdnFile.save(...p); }
		},
		{
			name: "asynchronous",
			open: (...p: Parameters<typeof DdnFile.openAsync>) => DdnFile.openAsync(...p),
			save: (...p: Parameters<typeof DdnFile.saveAsync>) => DdnFile.saveAsync(...p)
		}
	])("$name", ({ open, save }) =>
	{
		test("creates missing directories and writes a byte order mark", async () =>
		{
			const file: string = path.join(dir, "sub", "test.ddn");
			await save(Ddn.create().set("a/b", "ä€"), file);

			expect((await open(file)).get("a/b")).toBe("ä€");
			expect([...fs.readFileSync(file).subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
		});


		test("replaces files and leaves no temporary file behind", async () =>
		{
			const file: string = path.join(dir, "replace.ddn");
			await save(Ddn.create("a = 1; b = 2;"), file);
			await save(Ddn.create("c = 3;"), file);

			expect((await open(file)).toString(Ddn.SINGLE_LINE)).toBe("c = 3;");
			expect(fs.readdirSync(dir)).toEqual(["replace.ddn"]);
		});


		test("leaves no temporary file behind when saving fails", async () =>
		{
			fs.mkdirSync(path.join(dir, "target", "x"), { recursive: true });

			await expect(save(Ddn.create("a = 1;"), path.join(dir, "target"))).rejects.toThrow();
			expect(fs.readdirSync(dir)).toEqual(["target"]);
		});


		test("appends to files", async () =>
		{
			const file: string = path.join(dir, "append.ddn");
			await save(Ddn.create("a = 1;"), file, { append: true });
			await save(Ddn.create("b = 2;"), file, { append: true, multiLine: false });

			expect(fs.readFileSync(file, "utf-8")).toBe("\ufeffa = 1;\r\nb = 2;");
			expect((await open(file)).toString(Ddn.SINGLE_LINE)).toBe("a = 1; b = 2;");
		});


		test("throws for missing files unless errors are ignored", async () =>
		{
			const file: string = path.join(dir, "missing.ddn");

			await expect(open(file)).rejects.toThrow("ENOENT");
			expect((await open(file, { ignoreErrors: true })).elementCount).toBe(0);
		});


		test("encrypts files", async () =>
		{
			const file: string = path.join(dir, "encrypted.ddn");
			const encoder: AESGCM = new AESGCM(AESGCM.generateKey());
			await save(Ddn.create("a = 1; s { b = Text; }"), file, { encoder });

			expect(fs.readFileSync(file, "utf-8")).not.toContain("Text");
			expect((await open(file, { encoder })).get("s/b")).toBe("Text");
			await expect(open(file, { encoder: new AESGCM(AESGCM.generateKey()) })).rejects.toThrow(CryptoError);
			expect((await open(file, { encoder: new AESGCM(AESGCM.generateKey()), ignoreErrors: true })).elementCount).toBe(0);
		});


		test.each([
			{ encoding: "UTF-8 without byte order mark", data: Buffer.from("a = ä€;") },
			{ encoding: "UTF-16 LE", data: Buffer.from("\ufeffa = ä€;", "utf16le") },
			{ encoding: "UTF-16 BE", data: Buffer.from("\ufeffa = ä€;", "utf16le").swap16() },
			{ encoding: "an empty file", data: Buffer.alloc(0) }
		])("reads $encoding", async ({ data }) =>
		{
			const file: string = path.join(dir, "encoding.ddn");
			fs.writeFileSync(file, data);

			const ddn: DdnElement = await open(file);
			expect(ddn.get("a")).toBe((data.length > 0) ? "ä€" : undefined);
		});
	});
});
