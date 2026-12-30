import { createHash } from "node:crypto";
import type { Hash as NodeHash } from "node:crypto";
import * as fs from "node:fs";
import * as fsAsync from "node:fs/promises";
import * as path from "node:path";

import type { Encoder } from "../Encoder.js";
import type { Hash } from "../Hash.js";
import { HashBase } from "../HashBase.js";
import { MD5 } from "../MD5.js";
import { SHA1 } from "../SHA1.js";
import { SHA256 } from "../SHA256.js";
import { SHA384 } from "../SHA384.js";
import { SHA512 } from "../SHA512.js";
import { StringOp } from "../StringOp.js";
import { PathOp } from "./PathOp.js";



/**
 * This class provides file and directory operations.
 *
 * @remarks
 * Wildcards are `*` and `?` as in {@link StringOp.matches}; `*.*` matches all files. File names are compared without regard to
 * case on Windows and macOS and with regard to case on other platforms.
 */
export class FileOp
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private constants                                                                                                //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Determines if file names are case-sensitive on this platform. */
	private static readonly _CASE_SENSITIVE: boolean = !["win32", "darwin"].includes(process.platform);

	/** Names that are reserved on Windows. */
	private static readonly _RESERVED: RegExp = /^(?:CON|PRN|AUX|NUL|(?:COM|LPT)[1-9])$/i;

	/** Characters that Windows does not allow in paths. */
	private static readonly _INVALID_PATH: RegExp = /[|\0-\x1f]/;

	/** Characters that Windows does not allow in file names. */
	private static readonly _INVALID_NAME: RegExp = /[<>:"|?*\0-\x1f]/;

	/** Size of the parts in which files are read for hashing. */
	private static readonly _BUFFER_SIZE: number = 1_048_576;

	/** Hash algorithms that Node.js can calculate part by part. */
	private static readonly _ALGORITHMS: readonly (readonly [HashBase, string])[] = [
		[MD5.prototype, "md5"], [SHA1.prototype, "sha1"], [SHA256.prototype, "sha256"], [SHA384.prototype, "sha384"], [SHA512.prototype, "sha512"]
	];



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Lists files.
	 *
	 * @param directory - Directory.
	 * @param pattern - File name with wildcards.
	 * @param recursive - Determines if subdirectories are searched.
	 * @returns Returns the paths of the files relative to the directory. Links to directories are not followed.
	 */
	private static _getFiles(directory: string, pattern: string, recursive: boolean): string[]
	{
		const rval: string[] = [];
		for(const i of fs.readdirSync(directory, { withFileTypes: true }))
		{
			if(i.isDirectory())
			{
				if(recursive) { rval.push(...FileOp._getFiles(path.join(directory, i.name), pattern, true).map(m => path.join(i.name, m))); }
				continue;
			}

			if(!StringOp.matches(i.name, ((pattern === "*.*") ? "*" : pattern), FileOp._CASE_SENSITIVE)) { continue; }
			if(!i.isSymbolicLink() || !fs.statSync(path.join(directory, i.name), { throwIfNoEntry: false })?.isDirectory()) { rval.push(i.name); }
		}
		return rval;
	}


	/**
	 * Copies a file with its modification time.
	 *
	 * @param source - Source file.
	 * @param destination - Destination file.
	 * @param overwrite - Determines if an existing file is overwritten.
	 */
	private static _copyFile(source: string, destination: string, overwrite: boolean): void
	{
		fs.copyFileSync(source, destination, (overwrite ? 0 : fs.constants.COPYFILE_EXCL));

		const { atime, mtime } = fs.statSync(source);
		fs.utimesSync(destination, atime, mtime);
	}


	/**
	 * Gets the path of a file or directory without links.
	 *
	 * @param name - Path; it does not have to exist.
	 * @returns Returns the absolute path.
	 */
	private static _getRealPath(name: string): string
	{
		const full: string = path.resolve(name);
		if(fs.existsSync(full)) { return fs.realpathSync.native(full); }

		const parent: string = path.dirname(full);
		return ((parent === full) ? full : path.join(FileOp._getRealPath(parent), path.basename(full)));
	}


	/**
	 * Returns if a path is the same as or inside another path.
	 *
	 * @param name - Path.
	 * @param parent - Parent path.
	 * @returns Returns `true` if the path is inside the parent path, otherwise returns `false`.
	 */
	private static _isInside(name: string, parent: string): boolean
	{
		const relative: string = path.relative(FileOp._getRealPath(parent), FileOp._getRealPath(name));
		return ((relative !== "..") && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
	}


	/**
	 * Copies the contents of a directory.
	 *
	 * @param source - Source directory.
	 * @param destination - Destination directory.
	 * @param recursive - Determines if subdirectories are copied.
	 * @param overwrite - Determines if existing files are overwritten.
	 * @param errors - Array that receives errors; `undefined` to throw the first error.
	 */
	private static _copyDirectory(source: string, destination: string, recursive: boolean, overwrite: boolean, errors: unknown[] | undefined): void
	{
		const attempt = (action: () => void): void =>
		{
			try
			{
				action();
			}
			catch(ex)
			{
				if(errors === undefined) { throw ex; }
				errors.push(ex);
			}
		};

		attempt(() =>
		{
			fs.mkdirSync(destination, { recursive: true });
			for(const i of fs.readdirSync(source, { withFileTypes: true }))
			{
				const from: string = path.join(source, i.name);
				const to: string = path.join(destination, i.name);

				if(i.isDirectory())
				{
					if(recursive) { FileOp._copyDirectory(from, to, true, overwrite, errors); }
				}
				else if(i.isSymbolicLink() && fs.statSync(from, { throwIfNoEntry: false })?.isDirectory())
				{
					// The link itself is copied, because its target could contain the link.
					if(recursive) { attempt(() => { FileOp._copyLink(from, to, overwrite); }); }
				}
				else if(overwrite || !fs.existsSync(to)) { attempt(() => { FileOp._copyFile(from, to, overwrite); }); }
			}
		});
	}


	/**
	 * Copies a link to a directory.
	 *
	 * @param source - Link.
	 * @param destination - New link.
	 * @param overwrite - Determines if an existing link is replaced.
	 */
	private static _copyLink(source: string, destination: string, overwrite: boolean): void
	{
		if(fs.lstatSync(destination, { throwIfNoEntry: false })?.isSymbolicLink())
		{
			if(!overwrite) { return; }
			fs.unlinkSync(destination);
		}
		fs.symlinkSync(fs.readlinkSync(source), destination, "junction");
	}


	/**
	 * Creates an object that hashes data part by part.
	 *
	 * @param hash - Hash algorithm.
	 * @returns Returns the object, or `undefined` if the algorithm needs all data at once.
	 */
	private static _createHash(hash: Hash): NodeHash | undefined
	{
		// Derived classes can calculate something else.
		if(hash.hashBytes !== HashBase.prototype.hashBytes) { return undefined; }

		const name: string | undefined = FileOp._ALGORITHMS.find(m => (m[0].hash === hash.hash))?.[1];
		return ((name === undefined) ? undefined : createHash(name));
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Copies files.
	 *
	 * @param source - Source files; the file name may contain wildcards.
	 * @param destination - Destination directory; it is created if necessary.
	 * @param recursive - Determines if matching files in subdirectories are copied (into the same subdirectories of the
	 * destination).
	 * @param overwrite - Determines if existing files are overwritten; if `false`, an existing file is an error.
	 * @throws Error
	 * Thrown when a file cannot be copied.
	 */
	public static copyFiles(source: string, destination: string, recursive: boolean = false, overwrite: boolean = true): void
	{
		const directory: string = path.dirname(source);
		for(const i of FileOp._getFiles(directory, path.basename(source), recursive))
		{
			const target: string = path.join(destination, i);
			fs.mkdirSync(path.dirname(target), { recursive: true });
			FileOp._copyFile(path.join(directory, i), target, overwrite);
		}
	}


	/**
	 * Tries to copy a file.
	 *
	 * @param source - Source file.
	 * @param destination - Destination file.
	 * @param overwrite - Determines if an existing file is overwritten.
	 * @returns Returns `true` if the file has been copied, otherwise returns `false`.
	 */
	public static tryCopyFile(source: string, destination: string, overwrite: boolean = true): boolean
	{
		try
		{
			FileOp._copyFile(source, destination, overwrite);
			return true;
		}
		catch{ return false; }
	}


	/**
	 * Deletes files.
	 *
	 * @param fileName - File name; it may contain wildcards.
	 * @param recursive - Determines if matching files in subdirectories are deleted. Links to directories are not followed.
	 * @param ignoreErrors - Determines if files that cannot be deleted are skipped.
	 * @throws Error
	 * Thrown when the directory does not exist or a file cannot be deleted, unless errors are ignored.
	 */
	public static deleteFiles(fileName: string, recursive: boolean = false, ignoreErrors: boolean = false): void
	{
		const directory: string = path.dirname(fileName);
		let files: string[] = [];
		try
		{
			files = FileOp._getFiles(directory, path.basename(fileName), recursive);
		}
		catch(ex) { if(!ignoreErrors) { throw ex; } }

		for(const i of files)
		{
			try
			{
				fs.unlinkSync(path.join(directory, i));
			}
			catch(ex) { if(!ignoreErrors) { throw ex; } }
		}
	}


	/**
	 * Copies a directory.
	 *
	 * @remarks
	 * Links to files are copied as files, links to directories as links.
	 *
	 * @param source - Source directory.
	 * @param destination - Destination directory; it is created if necessary.
	 * @param recursive - Determines if subdirectories are copied.
	 * @param overwrite - Determines if existing files are overwritten; if `false`, they are skipped.
	 * @throws Error
	 * Thrown when a file cannot be copied, or when the destination is inside the source and subdirectories are copied.
	 */
	public static copyDirectory(source: string, destination: string, recursive: boolean = true, overwrite: boolean = true): void
	{
		if(!fs.statSync(source).isDirectory()) { throw new Error(`"${source}" is not a directory.`); }
		if(recursive && FileOp._isInside(destination, source)) { throw new Error("The destination directory is inside the source directory."); }

		FileOp._copyDirectory(source, destination, recursive, overwrite, undefined);
	}


	/**
	 * Copies a directory as far as possible.
	 *
	 * @param source - Source directory.
	 * @param destination - Destination directory; it is created if necessary.
	 * @param recursive - Determines if subdirectories are copied.
	 * @param overwrite - Determines if existing files are overwritten; if `false`, they are skipped.
	 * @returns Returns `true` if everything has been copied, otherwise returns `false`. All files that can be copied are copied.
	 */
	public static tryCopyDirectory(source: string, destination: string, recursive: boolean = true, overwrite: boolean = true): boolean
	{
		try
		{
			if(!fs.statSync(source).isDirectory() || (recursive && FileOp._isInside(destination, source))) { return false; }

			const errors: unknown[] = [];
			FileOp._copyDirectory(source, destination, recursive, overwrite, errors);
			return (errors.length === 0);
		}
		catch{ return false; }
	}


	/**
	 * Deletes the contents of a directory.
	 *
	 * @param directory - Directory.
	 * @param keep - Names of files or directories in this directory to keep; wildcards are allowed.
	 * @param ignoreErrors - Determines if errors are ignored.
	 * @returns Returns the paths of the files and directories that could not be deleted.
	 * @throws Error
	 * Thrown when the directory does not exist, or when files or directories could not be deleted, unless errors are ignored.
	 */
	public static purgeDirectory(directory: string, keep: string | Iterable<string> = [], ignoreErrors: boolean = false): string[]
	{
		const patterns: string[] = ((typeof keep === "string") ? [keep] : [...keep]);
		if(ignoreErrors && !fs.existsSync(directory)) { return []; }

		const rval: string[] = [];
		for(const i of fs.readdirSync(directory))
		{
			if(StringOp.matches(i, patterns, FileOp._CASE_SENSITIVE)) { continue; }

			const name: string = path.join(directory, i);
			try
			{
				fs.rmSync(name, { recursive: true });
			}
			catch{ rval.push(name); }
		}

		if(!ignoreErrors && (rval.length > 0)) { throw new Error(`Failed to delete ${rval.join(", ")}.`); }
		return rval;
	}


	/**
	 * Creates a new temporary directory in {@link PathOp.tempRoot}.
	 *
	 * @returns Returns the directory; only the current user can access it.
	 */
	public static createTempPath(): string
	{
		const rval: string = path.join(PathOp.tempRoot, StringOp.random(32));

		fs.mkdirSync(rval, { mode: 0o700 });
		return rval;
	}


	/**
	 * Deletes old temporary directories and files in {@link PathOp.tempRoot}.
	 *
	 * @remarks
	 * Entries that cannot be deleted (for example because they are in use) are skipped.
	 *
	 * @param maxAge - Age in milliseconds from which entries are deleted, measured from the last write time.
	 */
	public static cleanupTemporaryPaths(maxAge: number = 3_600_000): void
	{
		const limit: number = (Date.now() - maxAge);
		const root: string = PathOp.tempRoot;

		for(const i of fs.readdirSync(root))
		{
			const name: string = path.join(root, i);
			try
			{
				if(fs.lstatSync(name).mtimeMs < limit) { fs.rmSync(name, { recursive: true }); }
			}
			catch{} // The entry is in use or has already been deleted.
		}
	}


	/**
	 * Returns if a file name is valid on this platform.
	 *
	 * @remarks
	 * On Windows, reserved device names (CON, NUL, COM1, …) and names that end with a dot or a space are invalid as well. The
	 * method does not check if the directory exists or can be written.
	 *
	 * @param fileName - File name; may include a directory.
	 * @returns Returns `true` if the name is valid, otherwise returns `false`.
	 */
	public static isValidFileName(fileName: string): boolean
	{
		const name: string = fileName.slice(fileName.lastIndexOf("/") + 1);
		if((fileName.trim() === "") || fileName.includes("\0")) { return false; }
		if(process.platform !== "win32") { return (name !== ""); }

		const windowsName: string = path.win32.basename(fileName);
		if(/[/\\]$/.test(fileName) || FileOp._INVALID_PATH.test(fileName) || FileOp._INVALID_NAME.test(windowsName)) { return false; }
		return (!/[. ]$/.test(windowsName) && !FileOp._RESERVED.test(StringOp.beforeFirst(windowsName, ".").trimEnd()));
	}


	/**
	 * Hashes a file.
	 *
	 * @remarks
	 * With the algorithms of this library, the file is read part by part, so it can be larger than the memory.
	 *
	 * @example
	 * ```ts
	 * const hash: string = FileOp.hashFile("setup.exe", SHA256.HEX);
	 * ```
	 *
	 * @param fileName - File name.
	 * @param hash - Hash algorithm.
	 * @returns Returns the encoded hash.
	 * @throws Error
	 * Thrown when the file cannot be read.
	 */
	public static hashFile(fileName: string, hash: Hash): string
	{
		const hasher: NodeHash | undefined = FileOp._createHash(hash);
		if(hasher === undefined) { return hash.hashBytes(fs.readFileSync(fileName)); }

		const file: number = fs.openSync(fileName, "r");
		try
		{
			const buffer: Uint8Array = new Uint8Array(FileOp._BUFFER_SIZE);
			for(let i: number = fs.readSync(file, buffer); i > 0; i = fs.readSync(file, buffer)) { hasher.update(buffer.subarray(0, i)); }
		}
		finally { fs.closeSync(file); }

		return (hash as HashBase)._encode(hasher.digest());
	}


	/**
	 * Hashes a file.
	 *
	 * @param fileName - File name.
	 * @param hash - Hash algorithm.
	 * @returns Returns the encoded hash.
	 * @throws Error
	 * Thrown when the file cannot be read.
	 */
	public static async hashFileAsync(fileName: string, hash: Hash): Promise<string>
	{
		const hasher: NodeHash | undefined = FileOp._createHash(hash);
		if(hasher === undefined) { return hash.hashBytes(await fsAsync.readFile(fileName)); }

		for await(const i of fs.createReadStream(fileName, { highWaterMark: FileOp._BUFFER_SIZE })) { hasher.update(i as Uint8Array); }
		return (hash as HashBase)._encode(hasher.digest());
	}


	/**
	 * Encodes the contents of a file.
	 *
	 * @param fileName - File name.
	 * @param encoder - Encoder.
	 * @returns Returns the encoded contents.
	 * @throws Error
	 * Thrown when the file cannot be read.
	 */
	public static encodeFile(fileName: string, encoder: Encoder): string
	{
		return encoder.encodeBytes(fs.readFileSync(fileName));
	}


	/**
	 * Encodes the contents of a file.
	 *
	 * @param fileName - File name.
	 * @param encoder - Encoder.
	 * @returns Returns the encoded contents.
	 * @throws Error
	 * Thrown when the file cannot be read.
	 */
	public static async encodeFileAsync(fileName: string, encoder: Encoder): Promise<string>
	{
		return encoder.encodeBytes(await fsAsync.readFile(fileName));
	}
}
