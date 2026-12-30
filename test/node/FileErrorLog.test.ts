import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { FileErrorLog } from "../../src/node/index.js";



describe("FileErrorLog", () =>
{
	let dir: string = "";


	beforeEach(() =>
	{
		vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 9, 14, 30, 5, 123) });
		dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "spellbook-")), "log");
	});


	afterEach(() =>
	{
		vi.useRealTimers();
		fs.rmSync(path.dirname(dir), { recursive: true });
	});


	test("writes entries", () =>
	{
		const log: FileErrorLog = new FileErrorLog(dir, "app");
		log.write(new Error("Boom", { cause: new RangeError("inner") }), " unit test ");
		log.write("text");

		expect(log.currentFile).toBe(path.join(dir, "app-2026-12-09.log"));
		const text: string = fs.readFileSync(log.currentFile, "utf8");
		expect(text).toMatch(/^2026-12-09 14:30:05\.123 \[\d+\/\d+\] unit test\r?\nError: Boom\r?\n +at /);
		expect(text).toMatch(/RangeError: inner/);
		expect(text).toMatch(/\]\r?\n'text'\r?\n\r?\n$/);
	});


	test("deletes old files", () =>
	{
		fs.mkdirSync(dir);
		for(const i of ["app-2026-11-24.log", "app-2026-11-25.log", "other-2020-01-01.log", "app-x.log"]) { fs.writeFileSync(path.join(dir, i), ""); }

		new FileErrorLog(dir, "app").write(new Error("x"));
		expect(fs.readdirSync(dir).sort()).toEqual(["app-2026-11-25.log", "app-2026-12-09.log", "app-x.log", "other-2020-01-01.log"]);
	});


	test("stops at the maximum size", () =>
	{
		const log: FileErrorLog = new FileErrorLog(dir, "app", 14, 2048);
		for(let i: number = 0; i < 50; i++) { log.write(`entry ${i}`); }
		new FileErrorLog(dir, "app", 14, 2048).write("x".repeat(3000));

		const text: string = fs.readFileSync(log.currentFile, "utf8");
		expect(text.length).toBeLessThan(2048 + 200);
		expect(text).toContain("maximum size");
		expect(text).not.toContain("entry 49");
	});


	test("ignores errors while writing", () =>
	{
		fs.writeFileSync(dir, "");
		new FileErrorLog(dir, "app").write(new Error("x"));
	});


	test("invalid arguments", () =>
	{
		for(const i of ["", "a/b", "a:b"]) { expect(() => new FileErrorLog(dir, i)).toThrow(RangeError); }
		expect(() => new FileErrorLog(" ", "x")).toThrow(RangeError);
		expect(() => new FileErrorLog(dir, "x", 0)).toThrow(RangeError);
		expect(() => new FileErrorLog(dir, "x", 14, 100)).toThrow(RangeError);
	});
});
