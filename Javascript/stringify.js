/**
 * @file stringify.js
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * Licensed under the LXON Developer License (https://lxon.lebbex.com/license).
 * See the LICENSE file for the full notice.
 */

import fs from "fs";

import { ColorSRGB, ColorProfiled } from "./color.js";
import { Monetary } from "./numerics.js";
import { Enum, Doodad } from "./types.js";


// -------------------- Variable Declarations --------------------

let file; // Array of output pieces we're building
let depth; // Container nesting depth, 0 = root container
let wasNewline;



// -------------------- Stringify Functions --------------------

let trailContainers = true;

function stringify(obj, newlineAfterContainers = true, newlineAtEnd = true) {
	trailContainers = newlineAfterContainers;
	depth = -1;
	if (obj instanceof Map) {
		file = ["("];
		writeMap(obj);
	} else if (Array.isArray(obj)) {
		file = ["["];
		writeArray(obj);
	} else if (obj instanceof Doodad) {
		file = [];
		writeDoodad(obj)
	} else if (typeof obj === "object" && obj !== null) {
		file = ["{"];
		writeObject(obj)
	} else {
		throw new Error("Invalid root container. Must be of type Object, Array, Map or lxon.Doodad")
	}
	if (newlineAtEnd) {
		if (file.at(-1) !== "\n") file.push("\n");
	}
	return file.join("");
}


function stringifyFile(obj, dest, newlineAfterContainers = true, newlineAtEnd = true) {
	try {
		const content = stringify(obj, newlineAfterContainers, newlineAtEnd);
		fs.stringifyFileSync(dest, content, 'utf8');
	} catch (error) {
		console.error(`Failed to write file to ${dest}:`, error.message);
		throw error;
	}
}



// -------------------- Stringify Object --------------------

function writeObject(obj, wasArray) {
	wasNewline = false;
	depth++;
	const entries = Object.entries(obj)
	const len = entries.length;
	if (len === 0) {
		file.push("{}");
		depth--;
		return;
	}
	const inline = len < 3;
	if (!inline) {
		if (wasArray) file.push("{\n");
		else file.push("\n");
	}
	else if (depth > 0) file.push("{ ")
	let i = 0;
	for (const [key, value] of entries) {
		i++;
		file.push(inline ? "" : "\t".repeat(depth), cleanKey(key));
		writeColon(value, inline);
		writeValue(value, inline, i === len);
	}
	depth--;
	if (trailContainers && !inline && !wasNewline) {
		file.push("\n");
		wasNewline = true;
	}
}



// -------------------- Stringify Array --------------------

function writeArray(arr) {
	wasNewline = false;
	depth++;
	const len = arr.length;
	let inline = len < 5;
	if (len === 0) {
		file.push("[]");
		depth--;
		return;
	}
	for (const value of arr) {
		if (typeof value === "object") {
			if (value instanceof Date) continue;
			else if (value === null) continue;
			else if (value instanceof LinearColor) continue;
			else if (value instanceof Uint8Array) continue;
			else if (value instanceof ColorSRGB) continue;
			else if (value instanceof Enum) continue;
			inline = false;
			break;
		}
	}
	if (!inline) file.push("[\n")
	else if (depth > 0) file.push("[ ")
	let i = 0;
	for (const value of arr) {
		i++;
		file.push(inline ? "" : "\t".repeat(depth));
		writeValue(value, inline, i === len, true);
	}
	depth--;
	if (trailContainers && !inline && !wasNewline) {
		file.push("\n");
		wasNewline = true;
	}
}



// -------------------- Stringify Doodad --------------------

function writeDoodad(obj, wasDoodad) {
	wasNewline = false;
	depth++;
	const entries = Object.entries(obj.obj)
	const len = entries.length;
	if (len === 0) {
		file.push("{}");
		depth--;
		return;
	}
	let inline = len < 5;
	for (const [key, value] of entries) {
		if (typeof value === "object") {
			if (value instanceof Date) continue;
			else if (value === null) continue;
			else if (value instanceof LinearColor) continue;
			else if (value instanceof Uint8Array) continue;
			else if (value instanceof ColorSRGB) continue;
			inline = false;
			break;
		}
	}
	if (!wasDoodad) file.push(" ");
	let i = 0;
	if (len > 0) {
		const [firstKey, firstValue] = entries[0];
		file.push(cleanKey(firstKey));
		writeValue(firstValue, inline, len === 1, false, true);
		for (let i = 1; i < len; i++) {
			const [key, value] = entries[i];
			file.push(inline ? "" : "\t".repeat(depth), cleanKey(key[0]));
			writeValue(value, inline, i === len - 1, false, true);
		}
	}
	depth--;
	if (trailContainers && !inline && !wasNewline) {
		file.push("\n");
		wasNewline = true;
	}
}



// -------------------- Stringify Map --------------------

const keyTypes = [
	"", //  0 Number
	"&", // 1 Date
	"@", // 2 Keybind (Symbol)
	":", // 3 Boolean
	'"', // 4 String
	"",  // 5 Enum
	"",  // 6 Color SRGB
	""   // 7 Color Profiled
]


function getKeyType(key) {
	if (typeof key === 'number') return 0;
	if (typeof key === 'string') return 4;
	if (key instanceof Date) return 1;
	if (typeof key === 'symbol') return 2;
	if (typeof key === 'boolean') return 3;
	if (key instanceof ColorSRGB) return 6;
	if (key instanceof ColorProfiled) return 7;
	if (key instanceof Enum) return 5;
	if (key instanceof Monetary) return key.currency;
	throw new Error("Invalid map key type. Must be of type String, Number, Bool, Date, Monetary, Color, Keybind or Enum.")
}


function writeMap(obj) {
	wasNewline = false;
	depth++;
	// Test key type
	const keys = [...obj.keys()];
	if (keys.length === 0) {
		file.push("()");
		depth--;
		return;
	}
	let type = getKeyType(keys[0]);
	for (let i = 1; i < keys.length; i++) {
		if (getKeyType(keys[i]) !== type) {
			type = 7;
			break;
		}
	}
	const entries = [...obj.entries()];
	const len = entries.length;
	const inline = len < 3;
	if (type < 5) file.push("(", keyTypes[type], "\n");
	else file.push(keys[0].getKeyDeclaration(inline));
	let i = 0;
	for (const [key, value] of entries) {
		i++;
		writeMapKey(key, inline, type);
		writeColon(value, inline);
		writeValue(value, inline, i === len);
	}
	depth--;
	if (trailContainers && !inline && !wasNewline) {
		file.push("\n");
		wasNewline = true;
	}
}


function writeMapKey(key, inline, type) {
	switch (type) {
		case 0: // Number
			file.push(inline ? "" : "\t".repeat(depth), cleanNumber(key));
			break;
		case 1: // Date
			file.push(inline ? "" : "\t".repeat(depth), cleanDate(key));
			break;
		case 2: // Keybind
			file.push(inline ? "" : "\t".repeat(depth), cleanStringKey(Symbol.keyFor(key)));
			break;
		case 3: // Linear Color
			file.push(inline ? "" : "\t".repeat(depth), key.toStringRaw());
			break;
		case 4: // Boolean
			if (key) file.push(inline ? "" : "\t".repeat(depth), "$");
			else file.push(inline ? "" : "\t".repeat(depth), "!");
			break;
		case 5: // Color SRGB
			file.push(inline ? "" : "\t".repeat(depth), key.toHex());
			break;
		case 6: // Enum
			file.push(inline ? "" : "\t".repeat(depth), key.member);
			break;
		case 8: // String
			file.push(inline ? "" : "\t".repeat(depth), cleanStringKey(key));
			break;
	}
}


function cleanStringKey(key) {
	const len = key.length;
	if (len === 0) return key;
	let needsWork = key.charCodeAt(0) === 32; // leading space
	if (!needsWork) {
		for (let i = 0; i < len; i++) {
			const c = key.charCodeAt(i);
			if (c === 58 || c === 10 || c === 13 || c === 9) { // : \n \r \t
				needsWork = true;
				break;
			}
		}
	}
	if (!needsWork) return key;
	let result = '';
	let chunkStart = 0;
	let i = 0;
	if (key.charCodeAt(0) === 32) {
		result += '\\s';
		chunkStart = 1;
		i = 1;
	}
	for (; i < len; i++) {
		const c = key.charCodeAt(i);
		let escaped = null;
		switch (c) {
			case 58: escaped = '\\:'; break; // :
			case 10: escaped = '\\n'; break; // \n
			case 13: escaped = '\\r'; break; // \r
			case 9: escaped = '\\t'; break; // \t
		}
		if (escaped !== null) {
			result += key.slice(chunkStart, i) + escaped;
			chunkStart = i + 1;
		}
	}
	result += key.slice(chunkStart);
	return result;
}



// -------------------- Key Write Things --------------------

function writeColon(value, inline) {
	if (typeof value === "object") {
		if (value instanceof Date) { file.push(": "); }
		else if (value instanceof Uint8Array) { file.push(": "); }
		else if (value === null) { file.push(": "); }
		else if (value instanceof LinearColor) { file.push(": "); }
		else if (value instanceof ColorSRGB) { file.push(": "); }
		else if (value instanceof Enum) { file.push(": "); }
		else file.push(":");
		return;
	}
	file.push(": ");
}


function writeValue(value, inline, last, wasArray = false, wasDoodad = false) {
	const end = last ? "" : (inline ? " " : "\n");
	switch (typeof value) {
		case "string":
			if (value.length === 1) file.push("'", cleanStringFull(value), end); // Char
			else if (inline && !last) file.push('`', cleanString(value), "` "); // Inline String
			else file.push('"', cleanStringFull(value), end); // Multiline String
			break;
		case "boolean":
			if (value) file.push("$", end); // True
			else file.push("!", end); // False
			break;
		case "undefined":
			file.push("_", end); // Undefined
			break;
		case "symbol":
			if (inline && !last) file.push("@", cleanKeybind(value), "` "); // Inline Keybind
			else file.push('@', cleanKeybindFull(value), end); // Multiline Keybind
			break;
		case "number":
			file.push(cleanNumber(value), end); // Number
			break;
		case "object":
			if (value === null) {
				file.push("~", end); // Null
			}
			else if (value instanceof Uint8Array) {
				if (inline && !last) file.push("?", cleanBinary(value), "` "); // Inline Binary
				else file.push("?", cleanBinary(value), end); // Multiline Binary
			}
			else if (value instanceof Date) {
				file.push("&", cleanDate(value), end); // Date
			}
			else if (value instanceof Monetary) {
				file.push(value.toString(), end); // Monetary
			}
			else if (value instanceof ColorSRGB) {
				file.push(value.toString(), end); // Color SRGB
			}
			else if (value instanceof LinearColor) {
				file.push(value.toString(), end); // Linear Color
			}
			else if (value instanceof Enum) {
				if (inline && !last) file.push("*", value.toString(), "`", end); // Inline Enum
				else file.push("*", value.toString(), end); // Multiline Enum
			}
			else if (Array.isArray(value)) { // Array
				writeArray(value);
				if (end.length > 0) file.push(end);
			}
			else if (value instanceof Map) { // Map
				writeMap(value);
				if (end.length > 0) file.push(end);
			}
			else if (value instanceof Doodad) { // Doodad
				writeDoodad(value, wasDoodad);
				if (end.length > 0) file.push(end);
			}
			else {
				writeObject(value, wasArray); // Object
				if (end.length > 0) file.push(end);
			}
			break;
	}
}



// -------------------- Clean for Stringify --------------------

function cleanKey(key) {
	const out = [];
	const c0 = key.charCodeAt(0);
	if (c0 !== 9 && c0 !== 10 && c0 !== 13 && c0 !== 58 && c0 !== 32) out.push(key[0]);;
	for (let i = 1; i < key.length; i++) {
		const c = key.charCodeAt(i);
		if (c === 9 || c === 10 || c === 13 || c === 58) continue;
		out.push(key[i]);
	}
	return out.join("");
}


const cleanStringFullMap = {
	'\n': '\\n',
	'\r': '\\r',
	'\t': '\\t'
};
function cleanStringFull(str) {
	return str.replace(/[\n\r\t]/g, match => cleanStringFullMap[match]).replace(/ $/g, '\\s');
}


const cleanStringMap = {
	'\n': '\\n',
	'\r': '\\r',
	'\t': '\\t',
	'`': '\\`',
	'^': '\\^'
};
function cleanString(str) {
	return str.replace(/[\n\r\t`^]/g, match => cleanStringMap[match]);
}


function cleanKeybind(sym) {
	const str = Symbol.keyFor(sym);
	if (!str) return "";
	return str.replace(/[\n\r\t`^]/g, match => map[match]);
}


function cleanKeybindFull(sym) {
	return cleanKeybind(sym).replace(/ $/g, '\\s');
}


function cleanKeybindOrMember(string) {
	const regex = /[`^&$@#=\/*?]/g;
	return string.replace(regex, '\\$&').replace(/[\n\r\t]/g, '');
}


function cleanNumber(number) {
	if (Number.isNaN(number)) return "+";
	if (number === Infinity) return "%";
	if (number === -Infinity) return "-%";
	const str = number.toString();
	if (str.includes("e") || str.includes("E")) return str;
	const num = Math.abs(number);
	if (num > 0 && num < 1) return number < 0 ? "-" + str.slice(2) : str.slice(1);
	return str;
}


function cleanBinary(arr) {
	const out = [];
	for (let i = 0; i < arr.length; i++) {
		out.push(arr[i].toString(16).padStart(2, "0"));
	}
	return out.join("");
}


function cleanDate(date) {
	const out = [];
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth() + 1;
	const day = date.getUTCDate();
	const hour = date.getUTCHours();
	const min = date.getUTCMinutes();
	const sec = date.getUTCSeconds();
	const ms = date.getUTCMilliseconds();

	if (year >= 2000 && year <= 2099) out.push((year - 2000).toString().padStart(2, "0"));
	else out.push(year.toString().padStart(4, "0"));

	if (month !== 1 || day !== 1) {
		out.push("-", month.toString().padStart(2, "0"));
		if (day !== 1) {
			out.push("-", day.toString().padStart(2, "0"));
		}
	}
	if (hour !== 0 || min !== 0 || sec !== 0 || ms !== 0) {
		out.push("T", hour.toString().padStart(2, "0"));
		if (min !== 0 || sec !== 0 || ms !== 0) {
			out.push(":", min.toString().padStart(2, "0"));
			if (sec !== 0 || ms !== 0) {
				out.push(":", sec.toString().padStart(2, "0"));
				if (ms !== 0) out.push(".", ms.toString());
			}
		}
	}

	return out.join("");
}



// -------------------- Stringify Functions Inline --------------------

function stringifyInline(obj) {
	depth = -1;
	file = [];
	if (obj instanceof Map) {
		writeMapInline(obj);
	} else if (Array.isArray(obj)) {
		writeArrayInline(obj);
	} else if (obj instanceof Doodad) {
		writeDoodadInline(obj)
	} else if (typeof obj === "object" && obj !== null) {
		writeObjectInline(obj)
	} else {
		throw new Error("Invalid root container. Must be of type Object, Array, Map or lxon.Doodad")
	}
	return file.join("");
}


function stringifyFileInline(obj, dest) {
	try {
		const content = stringifyInline(obj);
		fs.stringifyFileSync(dest, content, 'utf8');
	} catch (error) {
		console.error(`Failed to write file to ${dest}:`, error.message);
		throw error;
	}
}



// -------------------- Stringify Object Inline --------------------

function writeObjectInline(obj) {
	depth++;
	const entries = Object.entries(obj)
	const len = entries.length;
	if (len === 0) {
		file.push("{}");
		depth--;
		return;
	}
	file.push("{");
	for (const [key, value] of entries) {
		file.push(cleanKey(key), ":");
		writeValueInline(value);
	}
	file.push("}");
	depth--;
}



// -------------------- Stringify Array --------------------

function writeArrayInline(arr) {
	depth++;
	const len = arr.length;
	if (len === 0) {
		file.push("[]");
		depth--;
		return;
	}
	file.push("[");
	let i = 0;
	for (const value of arr) {
		const wasString = typeof arr[i - 1] === 'string';
		const willString = typeof arr[i + 1] === 'string'
		writeValueInline(value, wasString, willString);
		i++;
	}
	file.push("]");
	depth--;
}



// -------------------- Stringify Doodad --------------------

function writeDoodadInline(obj) {
	depth++;
	const entries = Object.entries(obj.obj)
	const len = entries.length;
	if (len === 0) {
		file.push("{}");
		depth--;
		return;
	}
	for (let i = 0; i < len; i++) {
		const [key, value] = entries[i];
		file.push(cleanKey(key[0]));
		writeValueInline(value);
	}
	file.push("|");
	depth--;
}



// -------------------- Stringify Map Inline --------------------

function writeMapInline(obj) {
	depth++;
	// Test key type
	const keys = [...obj.keys()];
	if (keys.length === 0) {
		file.push("()");
		depth--;
		return;
	}
	let type = getKeyType(keys[0]);
	for (let i = 1; i < keys.length; i++) {
		if (getKeyType(keys[i]) !== type) {
			type = '7';
			break;
		}
	}
	const entries = [...obj.entries()];
	const len = entries.length;
	file.push("(", keyTypes[type]);
	for (const [key, value] of entries) {
		writeMapKeyInline(key, type);
		file.push(":");
		writeValueInline(value);
	}
	file.psuh(")");
	depth--;
}


function writeMapKeyInline(key, type) {
	switch (type) {
		case 0: // Number
			file.push(cleanNumber(key));
			break;
		case 1: // Date
			file.push(cleanDate(key));
			break;
		case 2: // Keybind
			file.push(cleanStringKey(key));
			break;
		case 3: // Linear Color
			file.push(key.toStringRaw());
			break;
		case 4: // Boolean
			if (key) file.push("$");
			else file.push("!");
			break;
		case 5: // Color SRGB
			file.push(key.toHex());
			break;
		case 6: // String char
		case 7: // String
			file.push(cleanStringKey(key));
			break;
	}
}



// -------------------- Key Write Things Inline --------------------

function writeValueInline(value, wasString = false, willString = false) {
	switch (typeof value) {
		case "string":
			if (value.length === 1) file.push("'", cleanStringFull(value), end); // Char
			else file.push(wasString ? "" : '`', cleanString(value), willString ? "^" : "`"); // String
			break;
		case "boolean":
			if (value) file.push("$"); // True
			else file.push("!"); // False
			break;
		case "undefined":
			file.push("_"); // Undefined
			break;
		case "symbol":
			file.push("@", cleanKeybind(value), "`"); // Keybind
			break;
		case "number":
			file.push(cleanNumber(value)); // Number
			break;
		case "object":
			if (value === null) {
				file.push("~"); // Null
			}
			else if (value instanceof Uint8Array) {
				file.push("?", cleanBinary(value), "`"); // Binary
			}
			else if (value instanceof Date) {
				file.push("&", cleanDate(value), " "); // Date
			}
			else if (value instanceof ColorSRGB) {
				file.push(value.toString(), " "); // Color SRGB
			}
			else if (value instanceof LinearColor) {
				file.push(value.toString(), " "); // Linear Color
			}
			else if (Array.isArray(value)) { // Array
				writeArrayInline(value);
			}
			else if (value instanceof Map) { // Map
				writeMapInline(value);
			}
			else if (value instanceof Doodad) { // Doodad
				writeDoodadInline(value);
			}
			else {
				writeObjectInline(value); // Object
			}
			break;
	}
}



export { stringify, stringifyFile, stringifyInline, stringifyFileInline };