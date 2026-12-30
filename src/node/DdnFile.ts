import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as fsAsync from "node:fs/promises";
import * as path from "node:path";

import { Ddn } from "../Ddn.js";
import { DdnElement } from "../DdnElement.js";
import type { DdnOptions } from "../DdnOptions.js";



/** Options for reading and writing ddn files. */
export interface DdnFileOptions extends DdnOptions
{
	/** Determines if an empty element is returned when the file does not exist or cannot be read or decoded. The default is `false`. */
	readonly ignoreErrors?: boolean;

	/** Determines if text is appended to an existing file. The default is `false`. */
	readonly append?: boolean;
}



/**
 * This class reads and writes ddn files.
 *
 * @remarks
 * Files are written as UTF-8 with byte order mark. UTF-8 with and without byte order mark, and UTF-16 with byte order mark can
 * be read.
 *
 * Unless {@link DdnFileOptions.append} is set, the element is written to a temporary file that replaces the target file when
 * complete, so an interrupted write does not leave a truncated file.
 *
 * @example
 * ```ts
 * const cfg: DdnElement = DdnFile.open("settings.ddn", { ignoreErrors: true });
 * cfg.set("window/size", [800, 600]);
 * DdnFile.save(cfg, "settings.ddn");
 * ```
 */
export class DdnFile
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Byte order mark. */
	private static readonly _BOM: string = "\ufeff";



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Decodes the contents of a file.
	 *
	 * @param data - Contents.
	 * @param options - Options.
	 * @returns Returns the root element.
	 */
	private static _parse(data: Uint8Array, options: DdnOptions): DdnElement
	{
		const bom: number = (((data[0] ?? 0) << 8) | (data[1] ?? 0));
		const encoding: string = ((bom === 0xfffe) ? "utf-16le" : ((bom === 0xfeff) ? "utf-16be" : "utf-8"));

		return Ddn.create(new TextDecoder(encoding).decode(data), options);
	}


	/**
	 * Gets the name of a temporary file in the directory of a file.
	 *
	 * @param file - Absolute file name.
	 * @returns Returns the absolute name of the temporary file.
	 */
	private static _getTempFile(file: string): string
	{
		return path.join(path.dirname(file), `~${randomUUID().replaceAll("-", "")}.tmp`);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Opens a ddn file.
	 *
	 * @param fileName - File name.
	 * @param options - Options; only {@link DdnFileOptions.ignoreErrors} and {@link DdnOptions.encoder} are used when reading.
	 * @returns Returns the root element.
	 * @throws Error
	 * Thrown when the file cannot be read or decoded, unless errors are ignored.
	 */
	public static open(fileName: string, options: DdnFileOptions = {}): DdnElement
	{
		try
		{
			return DdnFile._parse(fs.readFileSync(fileName), options);
		}
		catch(ex)
		{
			if(options.ignoreErrors !== true) { throw ex; }
			return new DdnElement();
		}
	}


	/**
	 * Opens a ddn file.
	 *
	 * @param fileName - File name.
	 * @param options - Options; only {@link DdnFileOptions.ignoreErrors} and {@link DdnOptions.encoder} are used when reading.
	 * @returns Returns the root element.
	 * @throws Error
	 * Thrown when the file cannot be read or decoded, unless errors are ignored.
	 */
	public static async openAsync(fileName: string, options: DdnFileOptions = {}): Promise<DdnElement>
	{
		try
		{
			return DdnFile._parse(await fsAsync.readFile(fileName), options);
		}
		catch(ex)
		{
			if(options.ignoreErrors !== true) { throw ex; }
			return new DdnElement();
		}
	}


	/**
	 * Saves an element to a file.
	 *
	 * @param element - Element.
	 * @param fileName - File name; missing directories are created.
	 * @param options - Options.
	 */
	public static save(element: DdnElement, fileName: string, options: DdnFileOptions = {}): void
	{
		const file: string = path.resolve(fileName);
		const text: string = element.toString(options);

		fs.mkdirSync(path.dirname(file), { recursive: true });

		if(options.append === true)
		{
			const size: number = (fs.statSync(file, { throwIfNoEntry: false })?.size ?? 0);
			fs.appendFileSync(file, ((size === 0) ? DdnFile._BOM : "") + text);
			return;
		}

		const temp: string = DdnFile._getTempFile(file);
		try
		{
			fs.writeFileSync(temp, DdnFile._BOM + text);
			fs.renameSync(temp, file);
		}
		finally { fs.rmSync(temp, { force: true }); }
	}


	/**
	 * Saves an element to a file.
	 *
	 * @remarks
	 * The text is created immediately, so the element can be changed while the file is written.
	 *
	 * @param element - Element.
	 * @param fileName - File name; missing directories are created.
	 * @param options - Options.
	 */
	public static async saveAsync(element: DdnElement, fileName: string, options: DdnFileOptions = {}): Promise<void>
	{
		const file: string = path.resolve(fileName);
		const text: string = element.toString(options);

		await fsAsync.mkdir(path.dirname(file), { recursive: true });

		if(options.append === true)
		{
			const size: number = await fsAsync.stat(file).then(m => m.size, () => 0);
			await fsAsync.appendFile(file, ((size === 0) ? DdnFile._BOM : "") + text);
			return;
		}

		const temp: string = DdnFile._getTempFile(file);
		try
		{
			await fsAsync.writeFile(temp, DdnFile._BOM + text);
			await fsAsync.rename(temp, file);
		}
		finally { await fsAsync.rm(temp, { force: true }); }
	}
}
