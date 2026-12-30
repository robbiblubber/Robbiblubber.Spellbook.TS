import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { BufferedFileWriter } from "../../src/node/index.js";
import type { WriteErrorEvent } from "../../src/node/index.js";



describe("BufferedFileWriter", () =>
{
	let dir: string = "";
	let file: string = "";


	/**
	 * Reads the file.
	 *
	 * @returns Returns the contents, or `undefined` if the file does not exist.
	 */
	function read(): string | undefined
	{
		return (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : undefined);
	}


	beforeEach(() =>
	{
		vi.useFakeTimers();
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "spellbook-"));
		file = path.join(dir, "x.log");
	});


	afterEach(() =>
	{
		vi.useRealTimers();
		fs.rmSync(dir, { recursive: true });
	});


	test("writes in intervals while running", () =>
	{
		using writer: BufferedFileWriter = new BufferedFileWriter(file, 100);
		writer.write("a");
		vi.advanceTimersByTime(1000);
		expect(read()).toBeUndefined();

		writer.start();
		writer.start();
		expect(writer.running).toBe(true);
		expect(read()).toBe("a");
		expect(vi.getTimerCount()).toBe(0);

		writer.writeLine("b");
		writer.writeLine();
		vi.advanceTimersByTime(99);
		expect(read()).toBe("a");
		vi.advanceTimersByTime(1);
		expect(read()).toBe(`ab${os.EOL}${os.EOL}`);
		expect(vi.getTimerCount()).toBe(0);
	});


	test("stop, flush and dispose write everything", () =>
	{
		const writer: BufferedFileWriter = new BufferedFileWriter(file);
		writer.start();
		writer.write("a");
		writer.stop();
		expect(writer.running).toBe(false);
		expect(read()).toBe("a");

		writer.write("b");
		writer.flush();
		expect(read()).toBe("ab");

		writer.write("c");
		writer[Symbol.dispose]();
		writer[Symbol.dispose]();
		expect(read()).toBe("abc");
		expect(() => { writer.write("x"); }).toThrow(/disposed/);
		expect(() => { writer.start(); }).toThrow(/disposed/);
	});


	test("keeps text that cannot be written", () =>
	{
		const events: WriteErrorEvent[] = [];
		const listener = (event: WriteErrorEvent): void => { events.push(event); };

		using writer: BufferedFileWriter = new BufferedFileWriter(path.join(dir, "sub", "x.log"), 100);
		writer.addWriteErrorListener(listener);
		writer.write("keep");
		expect(() => { writer.flush(); }).toThrow(/ENOENT/);
		expect(events).toHaveLength(0);

		writer.start();
		vi.advanceTimersByTime(100);
		expect(events).toHaveLength(2);
		expect(events[0]?.source).toBe(writer);
		expect(String(events[0]?.error)).toMatch(/ENOENT/);

		writer.removeWriteErrorListener(listener);
		vi.advanceTimersByTime(100);
		expect(events).toHaveLength(2);

		fs.mkdirSync(path.join(dir, "sub"));
		vi.advanceTimersByTime(100);
		expect(fs.readFileSync(path.join(dir, "sub", "x.log"), "utf8")).toBe("keep");
	});


	test("properties", () =>
	{
		using writer: BufferedFileWriter = new BufferedFileWriter(file);
		expect(writer.interval).toBe(250);
		expect(() => { writer.interval = 0; }).toThrow(RangeError);
		expect(() => { writer.fileName = " "; }).toThrow(RangeError);
		expect(() => new BufferedFileWriter("")).toThrow(RangeError);

		writer.newLine = "\n";
		writer.encoding = "latin1";
		writer.writeLine("ä");
		writer.flush();
		expect([...fs.readFileSync(file)]).toEqual([0xe4, 0x0a]);
	});
});
