import * as fs from "node:fs";
import { EOL } from "node:os";
import * as path from "node:path";
import { inspect } from "node:util";
import { threadId } from "node:worker_threads";

import type { ErrorLogWriter } from "../ErrorLogWriter.js";



/**
 * This class writes errors to a text file per day.
 *
 * @remarks
 * The files are named `<name>-yyyy-MM-dd.log` and are written in UTF-8. Each entry starts with a line with the local time, the
 * process and thread ids and the context, followed by the error with its stack trace and causes and an empty line.
 *
 * Files older than {@link FileErrorLog.retentionDays} days are deleted when the first entry is written. A file stops growing
 * when it reaches {@link FileErrorLog.maxFileSize}; the last line then says so. Several processes may write to the same
 * directory. Errors while writing are ignored.
 */
export class FileErrorLog implements ErrorLogWriter
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Text written when a file has reached its maximum size. */
	private static readonly _LIMIT_TEXT: string = "*** The log file has reached its maximum size; further entries of this day are discarded. ***";

	/** Number of attempts to open a file that another process is writing. */
	private static readonly _ATTEMPTS: number = 5;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Determines if old files have been deleted. */
	private _cleaned: boolean = false;

	/** Path of the file that has reached its maximum size. */
	private _fullFile: string | undefined = undefined;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param directory - Directory of the log files; it is created with the first entry.
	 * @param name - Name of the log files, for example the name of the application.
	 * @param retentionDays - Number of days files are kept.
	 * @param maxFileSize - Maximum size of a file in bytes.
	 * @throws RangeError
	 * Thrown when the directory or the name is empty, the name contains characters that are not allowed in file names,
	 * `retentionDays` is less than 1 or `maxFileSize` is less than 1024.
	 */
	public constructor(directory: string, public readonly name: string, public readonly retentionDays: number = 14, public readonly maxFileSize: number = 1_048_576)
	{
		if(directory.trim() === "") { throw new RangeError("The directory must not be empty."); }
		if((name.trim() === "") || /[<>:"|?*/\\\0-\x1f]/.test(name)) { throw new RangeError(`"${name}" cannot be used as a file name.`); }
		if(!(retentionDays >= 1)) { throw new RangeError("Files must be kept for at least one day."); }
		if(!(maxFileSize >= 1024)) { throw new RangeError("The maximum file size must be at least 1024 bytes."); }

		this.directory = path.resolve(directory);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Formats a date.
	 *
	 * @param time - Time.
	 * @returns Returns the local date as yyyy-MM-dd.
	 */
	private static _formatDate(time: Date): string
	{
		const month: string = String(time.getMonth() + 1).padStart(2, "0");
		return `${String(time.getFullYear()).padStart(4, "0")}-${month}-${String(time.getDate()).padStart(2, "0")}`;
	}


	/**
	 * Opens a file for appending.
	 *
	 * @remarks
	 * On Windows, a .NET process that writes to the file locks it for a moment; then the method tries again a few times.
	 *
	 * @param fileName - Path.
	 * @returns Returns the file descriptor.
	 */
	private static _open(fileName: string): number
	{
		for(let i: number = 1; ; i++)
		{
			try
			{
				return fs.openSync(fileName, "a");
			}
			catch(ex)
			{
				if((i === FileErrorLog._ATTEMPTS) || ((ex as NodeJS.ErrnoException).code !== "EBUSY")) { throw ex; }
				Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
			}
		}
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets the path of the file for a day.
	 *
	 * @param time - Time.
	 * @returns Returns the path.
	 */
	private _getFile(time: Date): string
	{
		return path.join(this.directory, `${this.name}-${FileErrorLog._formatDate(time)}.log`);
	}


	/**
	 * Appends an entry to a file.
	 *
	 * @param fileName - Path.
	 * @param entry - Entry.
	 */
	private _append(fileName: string, entry: string): void
	{
		if(fileName === this._fullFile) { return; }

		const file: number = FileErrorLog._open(fileName);
		try
		{
			const { size } = fs.fstatSync(file);
			if((size + Buffer.byteLength(entry)) <= this.maxFileSize)
			{
				fs.writeSync(file, entry);
				return;
			}

			this._fullFile = fileName;
			if(size < this.maxFileSize) { fs.writeSync(file, (FileErrorLog._LIMIT_TEXT + EOL)); }
		}
		finally { fs.closeSync(file); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Directory of the log files. */
	public readonly directory: string;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public properties                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets the path of the file that is written today. */
	public get currentFile(): string
	{
		return this._getFile(new Date());
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Formats a log entry.
	 *
	 * @param error - Error.
	 * @param context - Short description of where the error has occurred, `undefined` if unknown.
	 * @param time - Time of the entry.
	 * @returns Returns the entry, ending with an empty line.
	 */
	public static format(error: unknown, context: string | undefined, time: Date): string
	{
		const clock: string = [time.getHours(), time.getMinutes(), time.getSeconds()].map(m => String(m).padStart(2, "0")).join(":");
		const head: string = `${FileErrorLog._formatDate(time)} ${clock}.${String(time.getMilliseconds()).padStart(3, "0")} [${process.pid}/${threadId}] ${context?.trim() ?? ""}`;

		return `${head.trimEnd()}\n${inspect(error)}\n\n`.replaceAll(/\r?\n/g, EOL);
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Deletes log files that are older than {@link FileErrorLog.retentionDays} days.
	 *
	 * @remarks
	 * The age is taken from the date in the file name. Files that cannot be deleted are kept.
	 */
	public cleanup(): void
	{
		const now: Date = new Date();
		const limit: string = FileErrorLog._formatDate(new Date(now.getFullYear(), now.getMonth(), (now.getDate() - this.retentionDays)));
		const prefix: string = `${this.name}-`;

		try
		{
			for(const i of fs.readdirSync(this.directory))
			{
				const date: string = i.slice(prefix.length, -4);
				if(i.startsWith(prefix) && i.endsWith(".log") && /^\d{4}-\d\d-\d\d$/.test(date) && (date < limit)) { fs.rmSync(path.join(this.directory, i), { force: true }); }
			}
		}
		catch{} // The directory does not exist, or a file is in use.
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] ErrorLogWriter                                                                                       //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public write(error: unknown, context?: string): void
	{
		const now: Date = new Date();
		try
		{
			if(!this._cleaned)
			{
				this._cleaned = true;
				this.cleanup();
			}

			fs.mkdirSync(this.directory, { recursive: true });
			this._append(this._getFile(now), FileErrorLog.format(error, context, now));
		}
		catch{} // The log cannot write its own errors.
	}
}
