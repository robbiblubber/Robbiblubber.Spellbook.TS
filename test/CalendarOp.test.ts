import { describe, expect, test } from "vitest";

import { CalendarOp } from "../src/index.js";



describe("CalendarOp", () =>
{
	describe("timestamps", () =>
	{
		test.each([
			new Date(2024, 4, 1, 12, 0, 0, 500),
			new Date(1977, 7, 14),
			new Date(-2_840_140_800_000),                         // 1880, when time zones had offsets with seconds
			new Date(-60_000_000_000_000),                        // year 68
			new Date(0)
		])("keep the exact time: %s", d =>
		{
			expect(CalendarOp.tryParseTimestamp(CalendarOp.toTimestamp(d))).toEqual(d);
		});


		test("are written in local time", () =>
		{
			expect(CalendarOp.toTimestamp(new Date(2024, 4, 1, 12, 3, 4, 50))).toMatch(/^2024-05-01 12:03:04\.050[+-]\d\d:\d\d$/);
		});


		test("reject invalid dates", () =>
		{
			expect(() => CalendarOp.toTimestamp(new Date(NaN))).toThrow(RangeError);
			expect(() => CalendarOp.toTimestamp(new Date(8.64e15))).toThrow(RangeError);
			expect(CalendarOp.tryParseTimestamp("")).toBeUndefined();
		});
	});
});
