import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { PathOp } from "../../src/node/index.js";



describe("PathOp", () =>
{
	let dir: string = "";


	beforeEach(() =>
	{
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "spellbook-"));
		vi.stubEnv("XDG_DATA_HOME", dir);
		vi.stubEnv("LOCALAPPDATA", dir);
	});


	afterEach(() =>
	{
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
		PathOp.applicationPart = "";
		PathOp.tempRoot = undefined;
		fs.rmSync(dir, { recursive: true });
	});


	test("temporary paths", () =>
	{
		expect(PathOp.tempRoot).toBe(path.join(os.tmpdir(), "robbiblubber.org"));

		PathOp.tempRoot = path.join(dir, "temp");
		expect(fs.existsSync(path.join(dir, "temp"))).toBe(false);

		const file: string = PathOp.getTempFile();
		expect(path.dirname(file)).toBe(path.join(dir, "temp"));
		expect(file).toMatch(/[^.]\.tmp$/);
		expect(fs.existsSync(path.dirname(file))).toBe(true);
		expect(fs.existsSync(file)).toBe(false);
		expect(PathOp.getTempFile(" .log")).toMatch(/[^.]\.log$/);
		expect(PathOp.getTempFile()).not.toBe(file);
		expect(() => PathOp.getTempFile("/../x")).toThrow(RangeError);
	});


	test.skipIf(process.platform === "darwin")("configuration paths", () =>
	{
		PathOp.applicationPart = "/robbiblubber.org\\Tests/ Spellbook /";
		expect(PathOp.applicationPart).toBe("robbiblubber.org/Tests/Spellbook");
		expect(fs.readdirSync(dir)).toEqual([]);

		expect(PathOp.userConfigurationPath).toBe(path.join(dir, "robbiblubber.org", "Tests", "Spellbook"));
		expect(fs.existsSync(PathOp.userConfigurationPath)).toBe(true);
		expect(PathOp.userSettingsFile).toBe(path.join(PathOp.userConfigurationPath, "application.settings"));

		PathOp.applicationPart = "";
		expect(PathOp.userConfigurationPath).toBe(PathOp.systemUserConfigurationPath);
		for(const i of ["../x", "a/./b", "C:\\x"]) { expect(() => { PathOp.applicationPart = i; }).toThrow(RangeError); }
	});


	test("system paths of each platform", () =>
	{
		vi.stubGlobal("process", { ...process, platform: "win32", env: { PROGRAMDATA: "D:\\Data", LOCALAPPDATA: "D:\\Local" } });
		expect(PathOp.systemLocalConfigurationPath).toBe("D:\\Data");
		expect(PathOp.systemUserConfigurationPath).toBe("D:\\Local");

		vi.stubGlobal("process", { ...process, platform: "darwin" });
		expect(PathOp.systemUserConfigurationPath).toBe(path.join(os.homedir(), "Library", "Application Support"));

		vi.stubGlobal("process", { ...process, platform: "linux", env: { XDG_DATA_HOME: "relative" } });
		expect(PathOp.systemLocalConfigurationPath).toBe("/usr/share");
		expect(PathOp.systemUserConfigurationPath).toBe(path.join(os.homedir(), ".local", "share"));
	});


	test("application directory", () =>
	{
		expect(fs.existsSync(PathOp.applicationDirectory)).toBe(true);
	});
});
