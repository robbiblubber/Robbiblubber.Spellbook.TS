import { describe, expect, test } from "vitest";

import { CollectionOp } from "../src/index.js";



describe("CollectionOp", () =>
{
	const items: readonly number[] = Array.from({ length: 50 }, (_, n) => n);


	test("random items", () =>
	{
		expect(new Set(Array.from({ length: 200 }, () => CollectionOp.random(["a", "b"])))).toEqual(new Set(["a", "b"]));
		expect(CollectionOp.random([])).toBeUndefined();
		expect(new Set(CollectionOp.randomItems(items, 10)).size).toBe(10);
		expect(CollectionOp.randomItems(new Set([1, 2]), 10).sort()).toEqual([1, 2]);
		expect(() => CollectionOp.randomItems(items, -1)).toThrow(RangeError);
	});


	test("shuffling", () =>
	{
		const shuffled: number[] = CollectionOp.shuffled(items);
		expect(shuffled).not.toEqual(items);
		expect(shuffled.toSorted((m, n) => m - n)).toEqual(items);
		expect(items[0]).toBe(0);

		const list: number[] = [...items];
		expect(CollectionOp.shuffle(list)).toBe(list);
		expect(list).not.toEqual(items);
	});
});
