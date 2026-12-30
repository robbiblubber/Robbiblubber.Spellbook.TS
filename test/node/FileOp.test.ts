import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { AESGCM, Base62, Base64, GZip, Hex, MD5, SHA1, SHA256, SHA384, SHA512 } from "../../src/index.js";
import type { HashBase } from "../../src/index.js";
import { FileOp, PathOp } from "../../src/node/index.js";



describe("FileOp", () =>
{
	const cwd: string = process.cwd();
	let dir: string = "";
	let src: string = "";
	let dst: string = "";


	/**
	 * Lists all files.
	 *
	 * @param directory - Directory.
	 * @returns Returns the sorted relative paths with slashes.
	 */
	function list(directory: string): string[]
	{
		return fs.readdirSync(directory, { recursive: true, withFileTypes: true }).filter(m => !m.isDirectory())
			.map(m => path.relative(directory, path.join(m.parentPath, m.name)).replaceAll("\\", "/")).sort();
	}


	beforeEach(() =>
	{
		dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "spellbook-")));
		src = path.join(dir, "src");
		dst = path.join(dir, "dst");

		fs.mkdirSync(path.join(src, "sub", "deep"), { recursive: true });
		for(const i of ["a.txt", "b.log", "noext", "sub/c.txt", "sub/deep/d.txt"]) { fs.writeFileSync(path.join(src, i), path.basename(i)); }
		PathOp.tempRoot = path.join(dir, "temp");
	});


	afterEach(() =>
	{
		vi.unstubAllGlobals();
		process.chdir(cwd);
		PathOp.tempRoot = undefined;
		fs.rmSync(dir, { recursive: true });
	});


	test("copyFiles", () =>
	{
		FileOp.copyFiles(path.join(src, "*.txt"), dst);
		expect(list(dst)).toEqual(["a.txt"]);

		FileOp.copyFiles(path.join(src, "*.txt"), dst, true);
		expect(list(dst)).toEqual(["a.txt", "sub/c.txt", "sub/deep/d.txt"]);

		fs.rmSync(dst, { recursive: true });
		process.chdir(src);
		FileOp.copyFiles("*.*", dst);
		expect(list(dst)).toEqual(["a.txt", "b.log", "noext"]);

		expect(() => { FileOp.copyFiles(path.join(dir, "missing", "*"), dst); }).toThrow(/ENOENT/);
	});


	test("copyFiles without overwriting, and modification times", () =>
	{
		const target: string = path.join(dst, "a.txt");
		fs.mkdirSync(dst);
		fs.writeFileSync(target, "old");
		fs.utimesSync(path.join(src, "a.txt"), 1000, 2000);

		expect(() => { FileOp.copyFiles(path.join(src, "a.txt"), dst, false, false); }).toThrow(/EEXIST/);
		expect(fs.readFileSync(target, "utf8")).toBe("old");

		FileOp.copyFiles(path.join(src, "a.txt"), dst);
		expect(fs.readFileSync(target, "utf8")).toBe("a.txt");
		expect(fs.statSync(target).mtimeMs).toBe(2000000);
	});


	test("tryCopyFile", () =>
	{
		const source: string = path.join(src, "a.txt");
		expect(FileOp.tryCopyFile(source, path.join(dir, "b.txt"))).toBe(true);
		expect(FileOp.tryCopyFile(source, path.join(dir, "b.txt"), false)).toBe(false);
		expect(FileOp.tryCopyFile(path.join(dir, "missing"), path.join(dir, "c.txt"))).toBe(false);
	});


	test("copyDirectory", () =>
	{
		FileOp.copyDirectory(src, dst);
		expect(list(dst)).toEqual(list(src));

		fs.writeFileSync(path.join(dst, "a.txt"), "old");
		FileOp.copyDirectory(src, dst, true, false);
		expect(fs.readFileSync(path.join(dst, "a.txt"), "utf8")).toBe("old");

		FileOp.copyDirectory(src, path.join(dir, "flat"), false);
		expect(fs.readdirSync(path.join(dir, "flat")).sort()).toEqual(["a.txt", "b.log", "noext"]);
	});


	test("copyDirectory into itself or from a missing directory", () =>
	{
		const missing: string = path.join(dir, "missing");
		expect(() => { FileOp.copyDirectory(src, path.join(src, "copy")); }).toThrow(/inside/);
		expect(() => { FileOp.copyDirectory(src, src); }).toThrow(/inside/);
		expect(() => { FileOp.copyDirectory(missing, dst); }).toThrow(/ENOENT/);
		expect(() => { FileOp.copyDirectory(path.join(src, "a.txt"), dst); }).toThrow(/not a directory/);
		expect(FileOp.tryCopyDirectory(src, path.join(src, "sub", "copy"))).toBe(false);
		expect(FileOp.tryCopyDirectory(missing, dst)).toBe(false);
		expect(fs.existsSync(path.join(src, "copy"))).toBe(false);

		FileOp.copyDirectory(src, path.join(src, "copy"), false);
		expect(fs.existsSync(path.join(src, "copy", "a.txt"))).toBe(true);
		FileOp.copyDirectory(src, `${src}2`);
		FileOp.copyDirectory(src, path.join(dir, "..x"));
	});


	test("tryCopyDirectory continues after an error", () =>
	{
		fs.mkdirSync(path.join(dst, "b.log", "x"), { recursive: true });
		expect(FileOp.tryCopyDirectory(src, dst)).toBe(false);
		expect(list(dst)).toEqual(["a.txt", "noext", "sub/c.txt", "sub/deep/d.txt"]);

		fs.rmSync(path.join(dst, "b.log"), { recursive: true });
		expect(FileOp.tryCopyDirectory(src, dst)).toBe(true);
	});


	test("links to directories", () =>
	{
		fs.symlinkSync(src, path.join(src, "sub", "loop"), "junction");
		fs.mkdirSync(path.join(dir, "other"));
		fs.writeFileSync(path.join(dir, "other", "keep.txt"), "x");
		fs.symlinkSync(path.join(dir, "other"), path.join(src, "link"), "junction");

		FileOp.copyDirectory(src, dst);
		FileOp.copyDirectory(src, dst);
		expect(fs.lstatSync(path.join(dst, "link")).isSymbolicLink()).toBe(true);
		expect(() => { FileOp.copyDirectory(src, path.join(src, "link", "..", "src", "x")); }).toThrow(/inside/);
		expect(() => { FileOp.copyDirectory(src, path.join(src, "sub", "loop", "x")); }).toThrow(/inside/);

		FileOp.deleteFiles(path.join(src, "*"), true);
		expect(fs.existsSync(path.join(dir, "other", "keep.txt"))).toBe(true);
		FileOp.purgeDirectory(src);
		expect(fs.readdirSync(src)).toEqual([]);
		expect(fs.existsSync(path.join(dir, "other", "keep.txt"))).toBe(true);
	});


	test("deleteFiles", () =>
	{
		FileOp.deleteFiles(path.join(src, "*.txt"));
		expect(list(src)).toEqual(["b.log", "noext", "sub/c.txt", "sub/deep/d.txt"]);
		FileOp.deleteFiles(path.join(src, "?.txt"), true);
		expect(list(src)).toEqual(["b.log", "noext"]);

		process.chdir(src);
		FileOp.deleteFiles("b.log");
		expect(list(src)).toEqual(["noext"]);

		expect(() => { FileOp.deleteFiles(path.join(dir, "missing", "*")); }).toThrow(/ENOENT/);
		FileOp.deleteFiles(path.join(dir, "missing", "*"), false, true);
	});


	test("purgeDirectory", () =>
	{
		expect(FileOp.purgeDirectory(src, ["*.log", "sub"])).toEqual([]);
		expect(fs.readdirSync(src).sort()).toEqual(["b.log", "sub"]);
		FileOp.purgeDirectory(src, "sub");
		expect(list(src)).toEqual(["sub/c.txt", "sub/deep/d.txt"]);
		FileOp.purgeDirectory(src);
		expect(fs.readdirSync(src)).toEqual([]);

		expect(FileOp.purgeDirectory(path.join(dir, "missing"), [], true)).toEqual([]);
		expect(() => FileOp.purgeDirectory(path.join(dir, "missing"))).toThrow(/ENOENT/);
	});


	test("temporary paths", () =>
	{
		const old: string = FileOp.createTempPath();
		const fresh: string = FileOp.createTempPath();
		const file: string = PathOp.getTempFile();
		fs.writeFileSync(path.join(old, "x"), "x");
		fs.writeFileSync(file, "x");
		expect(path.dirname(old)).toBe(PathOp.tempRoot);

		const time: number = ((Date.now() / 1000) - 7200);
		fs.utimesSync(old, time, time);
		fs.utimesSync(file, time, time);
		FileOp.cleanupTemporaryPaths();
		expect(fs.readdirSync(PathOp.tempRoot)).toEqual([path.basename(fresh)]);

		FileOp.cleanupTemporaryPaths(-10000);
		expect(fs.readdirSync(PathOp.tempRoot)).toEqual([]);
	});


	test("isValidFileName", () =>
	{
		expect(FileOp.isValidFileName("a.txt")).toBe(true);
		expect(FileOp.isValidFileName(path.join(dir, "a.txt"))).toBe(true);
		for(const i of ["", " ", "a\0b", `${dir}/`]) { expect(FileOp.isValidFileName(i)).toBe(false); }

		vi.stubGlobal("process", { ...process, platform: "linux" });
		expect(FileOp.isValidFileName("a<b>?*|:.txt")).toBe(true);
		expect(FileOp.isValidFileName("CON")).toBe(true);

		vi.stubGlobal("process", { ...process, platform: "win32" });
		for(const i of ["a<b>?*|:.txt", "a?", "CON", "nul.txt", "COM1 .log", "a.", "a ", "C:\\x\\", "C:\\x|y\\a.txt"]) { expect(FileOp.isValidFileName(i)).toBe(false); }
		for(const i of ["CONSOLE.txt", "C:\\x\\a.txt", "C:/x/a.txt"]) { expect(FileOp.isValidFileName(i)).toBe(true); }
	});


	test("hashes and encodes files", async () =>
	{
		/** Algorithm that cannot be calculated part by part. */
		class Reversed extends SHA256
		{
			public override hash(data: Uint8Array): Uint8Array { return super.hash(data).reverse(); }
		}

		const file: string = path.join(dir, "data.bin");
		const algorithms: HashBase[] = [MD5.HEX, SHA1.BASE64, SHA256.BASE62, SHA384.INVERTED_BASE62, SHA512.HEX, new Reversed()];
		for(const size of [0, 1000, 3_000_001])
		{
			const data: Uint8Array = Uint8Array.from({ length: size }, (_, n) => ((n * 7) + (n >> 8)));
			fs.writeFileSync(file, data);
			for(const i of algorithms)
			{
				expect(FileOp.hashFile(file, i)).toBe(i.hashBytes(data));
				expect(await FileOp.hashFileAsync(file, i)).toBe(i.hashBytes(data));
			}
		}

		const data: Uint8Array = Uint8Array.from([1, 2, 3, 250]);
		fs.writeFileSync(file, data);
		for(const i of [Hex.DEFAULT, Base62.DEFAULT, Base64.DEFAULT]) { expect(FileOp.encodeFile(file, i)).toBe(i.encodeBytes(data)); }

		const aes: AESGCM = new AESGCM(AESGCM.generateKey());
		expect(aes.decodeToBytes(await FileOp.encodeFileAsync(file, aes))).toEqual(data);
		expect(GZip.BASE64.decodeToBytes(FileOp.encodeFile(file, GZip.BASE64))).toEqual(data);

		expect(() => FileOp.hashFile(path.join(dir, "missing"), SHA256.HEX)).toThrow(/ENOENT/);
		await expect(FileOp.hashFileAsync(path.join(dir, "missing"), SHA256.HEX)).rejects.toThrow(/ENOENT/);
	});
});
