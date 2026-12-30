import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { ErrorLog, TaskOp } from "../src/index.js";
import type { ErrorReportedEvent } from "../src/index.js";



describe("ErrorLog", () =>
{
	const entries: [unknown, string | undefined][] = [];
	const events: ErrorReportedEvent[] = [];
	const failing = (): void => { throw new Error("listener failed"); };
	const listener = (event: ErrorReportedEvent): void => { events.push(event); };


	beforeEach(() =>
	{
		entries.length = 0;
		events.length = 0;
		ErrorLog.current = { write: (error, context) => { entries.push([error, context]); } };
	});


	afterEach(() =>
	{
		ErrorLog.current = undefined;
		ErrorLog.removeReportedListener(failing);
		ErrorLog.removeReportedListener(listener);
	});


	test("does nothing without a log and ignores errors of the log", () =>
	{
		ErrorLog.current = undefined;
		ErrorLog.write(new Error("x"));
		ErrorLog.report(new Error("x"));

		ErrorLog.current = { write: failing };
		ErrorLog.write(new Error("x"));
	});


	test("write does not inform listeners", () =>
	{
		ErrorLog.addReportedListener(listener);
		ErrorLog.write("x", "ctx");
		expect(entries).toEqual([["x", "ctx"]]);
		expect(events).toHaveLength(0);
	});


	test("report writes and informs all listeners", () =>
	{
		const error: Error = new Error("x");
		ErrorLog.addReportedListener(failing);
		ErrorLog.addReportedListener(listener);
		ErrorLog.report(error, "ctx");

		expect(events).toHaveLength(1);
		expect(events[0]?.error).toBe(error);
		expect(events[0]?.context).toBe("ctx");
		expect(entries).toHaveLength(2);
		expect(entries[0]?.[0]).toBe(error);
		expect((entries[1]?.[0] as Error).message).toBe("listener failed");

		ErrorLog.removeReportedListener(listener);
		ErrorLog.report(error);
		expect(events).toHaveLength(1);
	});


	test("errors of forgotten promises are reported", async () =>
	{
		const controller: AbortController = new AbortController();
		controller.abort();

		TaskOp.forget(Promise.resolve(1), "a");
		TaskOp.forget(Promise.reject(controller.signal.reason as Error), "b");
		TaskOp.forget(Promise.reject(new Error("x")), "c");

		await vi.waitFor(() => { expect(entries).toHaveLength(1); });
		expect(entries[0]?.[1]).toBe("c");
	});
});
