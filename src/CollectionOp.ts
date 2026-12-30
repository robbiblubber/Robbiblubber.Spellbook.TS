/**
 * This class provides collection operation methods.
 *
 * @remarks
 * Random selection and shuffling use `Math.random` and are not suitable for security purposes.
 */
export class CollectionOp
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets a random item.
	 *
	 * @typeParam T - Item type.
	 * @param items - Items.
	 * @returns Returns a random item, or `undefined` if there are none.
	 */
	public static random<T>(items: Iterable<T>): T | undefined
	{
		const list: T[] = [...items];
		return list[Math.floor(Math.random() * list.length)];
	}


	/**
	 * Gets a number of distinct random items.
	 *
	 * @typeParam T - Item type.
	 * @param items - Items.
	 * @param count - Number of items; fewer are returned if there are not enough.
	 * @returns Returns a new array with the items in random order.
	 * @throws RangeError
	 * Thrown when the count is negative.
	 */
	public static randomItems<T>(items: Iterable<T>, count: number): T[]
	{
		if(!Number.isInteger(count) || (count < 0)) { throw new RangeError("The count must be a positive integer."); }
		return CollectionOp.shuffled(items).slice(0, count);
	}


	/**
	 * Returns items in random order.
	 *
	 * @typeParam T - Item type.
	 * @param items - Items; the collection is not changed.
	 * @returns Returns a new array with the items in random order.
	 */
	public static shuffled<T>(items: Iterable<T>): T[]
	{
		return CollectionOp.shuffle([...items]);
	}


	/**
	 * Shuffles an array in place.
	 *
	 * @typeParam T - Item type.
	 * @param items - Array.
	 * @returns Returns the array.
	 */
	public static shuffle<T>(items: T[]): T[]
	{
		for(let i: number = (items.length - 1); i > 0; i--)
		{
			const k: number = Math.floor(Math.random() * (i + 1));
			[items[i], items[k]] = [items[k] as T, items[i] as T];
		}
		return items;
	}
}
