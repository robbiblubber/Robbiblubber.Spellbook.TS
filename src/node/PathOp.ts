import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { StringOp } from "../StringOp.js";



/**
 * This class provides application, configuration and temporary paths.
 *
 * @remarks
 * The local configuration path is shared by all users of the machine, the user configuration path belongs to the current user.
 * Both are extended by {@link PathOp.applicationPart}. The locations are the same as in .NET, so applications can share their
 * files:
 *
 * | System | Local | User |
 * | --- | --- | --- |
 * | Windows | `%PROGRAMDATA%` | `%LOCALAPPDATA%` |
 * | macOS | `/usr/share` | `~/Library/Application Support` |
 * | Linux | `/usr/share` | `$XDG_DATA_HOME` or `~/.local/share` |
 *
 * @example
 * ```ts
 * PathOp.applicationPart = "robbiblubber.org/MyApp";
 * const cfg: DdnElement = DdnFile.open(PathOp.userSettingsFile, { ignoreErrors: true });
 * ```
 */
export class PathOp
{
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static fields                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Directory names of the application part. */
	private static _applicationPart: readonly string[] = [];

	/** Root directory for temporary files, `undefined` for the default. */
	private static _tempRoot: string | undefined = undefined;



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// private static methods                                                                                           //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a directory if it does not exist.
	 *
	 * @param directory - Directory.
	 * @returns Returns the directory.
	 */
	private static _ensure(directory: string): string
	{
		fs.mkdirSync(directory, { recursive: true });
		return directory;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static properties                                                                                         //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/** Gets or sets the application part of the configuration paths, for example "robbiblubber.org/MyApp". */
	public static get applicationPart(): string
	{
		return PathOp._applicationPart.join("/");
	}


	/**
	 * Sets the application part of the configuration paths.
	 *
	 * @param value - Application part; `/` and `\` separate directories. An empty string uses the system paths directly.
	 * @throws RangeError
	 * Thrown when the application part leaves the configuration path.
	 */
	public static set applicationPart(value: string)
	{
		const parts: string[] = value.split(/[/\\]/).map(m => m.trim()).filter(m => m !== "");

		if(parts.some(m => ((m === ".") || (m === ".." ) || m.includes(":")))) { throw new RangeError("The application part must consist of directory names."); }
		PathOp._applicationPart = parts;
	}


	/** Gets the system local (machine-wide) configuration path. */
	public static get systemLocalConfigurationPath(): string
	{
		return ((process.platform === "win32") ? (process.env.PROGRAMDATA ?? "C:\\ProgramData") : "/usr/share");
	}


	/** Gets the system user configuration path. */
	public static get systemUserConfigurationPath(): string
	{
		switch(process.platform)
		{
			case "win32": return (process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"));
			case "darwin": return path.join(os.homedir(), "Library", "Application Support");
			default:
			{
				const data: string = (process.env.XDG_DATA_HOME ?? "");
				return (path.isAbsolute(data) ? data : path.join(os.homedir(), ".local", "share"));
			}
		}
	}


	/** Gets the local (machine-wide) configuration path of the application; the directory is created if it does not exist. */
	public static get localConfigurationPath(): string
	{
		return PathOp._ensure(path.join(PathOp.systemLocalConfigurationPath, ...PathOp._applicationPart));
	}


	/** Gets the user configuration path of the application; the directory is created if it does not exist. */
	public static get userConfigurationPath(): string
	{
		return PathOp._ensure(path.join(PathOp.systemUserConfigurationPath, ...PathOp._applicationPart));
	}


	/** Gets the user settings file; its directory is created if it does not exist. */
	public static get userSettingsFile(): string
	{
		return path.join(PathOp.userConfigurationPath, "application.settings");
	}


	/** Gets the directory of the script that has been started, or the directory of the executable if there is none. */
	public static get applicationDirectory(): string
	{
		return path.dirname(path.resolve(process.argv[1] ?? process.execPath));
	}


	/** Gets or sets the root directory for temporary files; the directory is created if it does not exist. */
	public static get tempRoot(): string
	{
		return PathOp._ensure(PathOp._tempRoot ?? path.join(os.tmpdir(), "robbiblubber.org"));
	}


	/**
	 * Sets the root directory for temporary files.
	 *
	 * @param value - Directory; `undefined` restores the default, "robbiblubber.org" in the temporary directory of the system.
	 */
	public static set tempRoot(value: string | undefined)
	{
		PathOp._tempRoot = value;
	}



	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	// public static methods                                                                                            //
	//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

	/**
	 * Gets a unique temporary file name in {@link PathOp.tempRoot}; the file is not created.
	 *
	 * @param extension - File extension, with or without leading dot.
	 * @returns Returns the file name.
	 * @throws RangeError
	 * Thrown when the extension contains a directory separator.
	 */
	public static getTempFile(extension: string = "tmp"): string
	{
		if(/[/\\]/.test(extension)) { throw new RangeError("The extension must not contain directory separators."); }
		return path.join(PathOp.tempRoot, `${StringOp.random()}.${extension.trim().replace(/^\.+/, "")}`);
	}
}
