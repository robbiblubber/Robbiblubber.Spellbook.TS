import * as fs from "node:fs";
import { EOL } from "node:os";

import { WriteErrorEvent } from "./WriteErrorEvent.js";



/**
 * This class provides a buffered file writer. Text is collected in memory and appended to the file in regular intervals while
 * the writer is running.
 *
 * @remarks
 * {@link BufferedFileWriter.stop}, {@link BufferedFileWriter.flush} and disposing write all pending text. Text written while the
 * writer is stopped is written on the next flush, start or dispose. The process does not end while a running writer waits for its
 * next interval with pending text; only `process.exit()` discards the text.
 *
 * When writing fails in the background, the text stays pending and is retried in the next interval, and the listeners are
 * informed. {@link BufferedFileWriter.flush} throws the error instead. A process whose text cannot be written can end.
 *
 * @example
 * ```ts
 * using writer: BufferedFileWriter = new BufferedFileWriter("import.log");
 * writer.start();
 * writer.writeLine("Started.");
 * ```
 */
export class BufferedFileWriter implements Disposable
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private fields                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Pending text. */
	private _pending: string = "";

	/** File name. */
	private _fileName: string = "";

	/** Write interval in milliseconds. */
	private _interval: number = 250;

	/** Determines if the writer is running. */
	private _running: boolean = false;

	/** Determines if the writer has been disposed. */
	private _disposed: boolean = false;

	/** Timer for the next interval, `undefined` if there is nothing to write. */
	private _timer: NodeJS.Timeout | undefined = undefined;

	/** Listeners for write errors. */
	private readonly _writeErrorListeners: Set<(event: WriteErrorEvent) => void> = new Set();



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// constructors                                                                                                     //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a new instance of this class.
	 *
	 * @param fileName - File name.
	 * @param interval - Write interval in milliseconds.
	 * @throws RangeError
	 * Thrown when the file name is empty or the interval is less than 1.
	 */
	public constructor(fileName: string, interval: number = 250)
	{
		this.fileName = fileName;
		this.interval = interval;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private methods                                                                                                  //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Throws an error if the writer has been disposed. */
	private _checkDisposed(): void
	{
		if(this._disposed) { throw new Error("The writer has been disposed."); }
	}


	/** Appends the pending text to the file. */
	private _writePending(): void
	{
		if(this._pending === "") { return; }

		fs.appendFileSync(this._fileName, this._pending, { encoding: this.encoding });
		this._pending = "";
	}


	/** Writes the pending text and informs the listeners about an error. */
	private _writeInBackground(): void
	{
		clearTimeout(this._timer);
		this._timer = undefined;

		try
		{
			this._writePending();
		}
		catch(ex)
		{
			this._schedule(false);

			const event: WriteErrorEvent = new WriteErrorEvent(this, ex);
			for(const i of [...this._writeErrorListeners]) { i(event); }
		}
	}


	/**
	 * Starts the timer if text is pending.
	 *
	 * @param wait - Determines if the process waits for the timer before it ends.
	 */
	private _schedule(wait: boolean): void
	{
		if(!this._running || (this._pending === "") || (this._timer !== undefined)) { return; }

		this._timer = setTimeout(() => { this._writeInBackground(); }, this._interval);
		if(!wait) { this._timer.unref(); }
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public fields                                                                                                    //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Line terminator used by {@link BufferedFileWriter.writeLine}; the default is that of the system. */
	public newLine: string = EOL;

	/** Text encoding; the default is UTF-8 without byte order mark. */
	public encoding: BufferEncoding = "utf8";



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public properties                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets or sets the file name. Pending text is written to the file that is set when it is flushed. */
	public get fileName(): string
	{
		return this._fileName;
	}


	/**
	 * Sets the file name.
	 *
	 * @param value - File name.
	 * @throws RangeError
	 * Thrown when the file name is empty.
	 */
	public set fileName(value: string)
	{
		if(value.trim() === "") { throw new RangeError("The file name must not be empty."); }
		this._fileName = value;
	}


	/** Gets or sets the write interval in milliseconds; changes take effect after the current interval. */
	public get interval(): number
	{
		return this._interval;
	}


	/**
	 * Sets the write interval.
	 *
	 * @param value - Interval in milliseconds.
	 * @throws RangeError
	 * Thrown when the interval is less than 1.
	 */
	public set interval(value: number)
	{
		if(!(value >= 1)) { throw new RangeError("The interval must be at least 1 millisecond."); }
		this._interval = value;
	}


	/** Gets if the writer is running. */
	public get running(): boolean
	{
		return this._running;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public methods                                                                                                   //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Adds a listener for errors that occur when text is written in the background; the text stays pending.
	 *
	 * @param listener - Listener.
	 */
	public addWriteErrorListener(listener: (event: WriteErrorEvent) => void): void
	{
		this._writeErrorListeners.add(listener);
	}


	/**
	 * Removes a listener for write errors.
	 *
	 * @param listener - Listener.
	 */
	public removeWriteErrorListener(listener: (event: WriteErrorEvent) => void): void
	{
		this._writeErrorListeners.delete(listener);
	}


	/**
	 * Starts the writer and writes text that is pending.
	 *
	 * @throws Error
	 * Thrown when the writer has been disposed.
	 */
	public start(): void
	{
		this._checkDisposed();
		if(this._running) { return; }

		this._running = true;
		this._writeInBackground();
	}


	/** Stops the writer and writes all pending text. The listeners are informed about an error. */
	public stop(): void
	{
		this._running = false;
		this._writeInBackground();
	}


	/**
	 * Writes a string.
	 *
	 * @param s - String.
	 * @throws Error
	 * Thrown when the writer has been disposed.
	 */
	public write(s: string): void
	{
		this._checkDisposed();

		this._pending += s;
		this._schedule(true);
	}


	/**
	 * Writes a string followed by {@link BufferedFileWriter.newLine}.
	 *
	 * @param s - String.
	 * @throws Error
	 * Thrown when the writer has been disposed.
	 */
	public writeLine(s: string = ""): void
	{
		this.write(s + this.newLine);
	}


	/**
	 * Writes all pending text to the file now.
	 *
	 * @throws Error
	 * Thrown when the file cannot be written; the text stays pending.
	 */
	public flush(): void
	{
		this._writePending();
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// [interface] Disposable                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	public [Symbol.dispose](): void
	{
		if(this._disposed) { return; }

		this._disposed = true;
		this.stop();
	}
}
