/**
 * @file lxon.js
 * @description Official JavaScript reference parser and stringifier for LXON.
 * 
 * Copyright 2026 Nicholas (Jasper) Birla-Eliade. All rights reserved.
 * 
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 * 
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */


import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { inspect } from "util";

import { ColorSRGB, ColorProfiled } from "./color.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



class LxonError extends Error {
	constructor(message) {
		const stop = new Set(["\n", "\r", "\t"]);
		let start = chi;
		let end = chi;
		for (let k = 0; k < 20 && start > 0; k++) {
			if (stop.has(file[start - 1])) break;
			start--;
		}
		for (let k = 0; k < 20 && end < file.length; k++) {
			if (stop.has(file[end])) break;
			end++;
		}
		const line = file.slice(start, end);
		super(message + `\n⤷ at line ${ln}, column ${col}\n→ ` + line + " ←\n  " + " ".repeat(chi - start) + "^");
		this.name = "LxonError";
	}
}


function insertDecimal(bigIntValue, dec) {
	if (dec == 0) return bigIntValue.toString();
	const isNegative = bigIntValue < 0n;
	let str = (isNegative ? -bigIntValue : bigIntValue).toString();
	if (str.length <= dec) str = str.padStart(dec + 1, '0');
	const pivot = str.length - dec;
	const integerPart = str.slice(0, pivot);
	const decimalPart = str.slice(pivot);
	return `${isNegative ? '-' : ''}${integerPart}.${decimalPart}`;
}


/**
 * Represents a monetary value, with an optional currency.
 */
class Monetary {
	/**
	 * @param {value} [indent] - If a string, represents the currency code. If a number, represents the decimal position of the undefined currency.
	 * @param {number} [number] - Represents the integral monetary amount with decimal position excluded.
	 */
	constructor(ident, number) {
		if (typeof ident === "number") {
			this.currency = undefined;
			this.decimal = ident;
			this.number = number;
		}
		else if (typeof ident === "string") {
			this.currency = ident;
			this.number = number;
		}
		else throw Error("Invalid 'indent' argument when creating Monetary value. Must be of type number or string.")
	}

	[inspect.custom](depth, options, inspectFn) {
		if (this.currency == undefined) {
			const label = options.stylize('$', 'special');
			const number = options.stylize(insertDecimal(this.number, this.decimal), 'number');
			return `${label}(${number})`;
		}
		const label = options.stylize('$' + this.currency, 'special');
		const number = options.stylize(this.number.toString(), "number");
		return `${label}(${number})`;
	}

	/**
	* For internal usage only.
	  */
	getKeyDeclaration(inline) {
		if (inline) {
			if (this.currency == undefined) return "($";
			return `($${this.currency}.`;
		}
		if (this.currency == undefined) return "($\n";
		return `($${this.currency}\n`;
	}

	/**
	* Formats the whole value to a string, as "$[currency].[amount]" or simply "$[amount with decimal]" if using an unspecified currency.
	  */
	toString() {
		if (this.currency == undefined) return `$${insertDecimal(this.number, this.decimal)}`
		return `$${this.currency}.${this.number}`
	}

	/**
	* Formats the amount to a string, excluding a decimal point if using a specified currency.
	  */
	getNumber() {
		if (this.currency == undefined) return insertDecimal(this.number, this.decimal)
		return this.number.toString();
	}
}



class Enum {
	constructor(member, optionalType) {
		this.member = member ? member.trim() : '';
		this.type = optionalType ? optionalType.trim() : undefined;
	}

	toString() {
		if (this.type == undefined) return `*:${this.member}`;
		return `${this.type}:${this.member}`;
	}

	[inspect.custom](depth, options, inspectFn) {
		const label = options.stylize('Enum', 'special');
		if (this.type == undefined) {
			const mem = inspectFn(this.member, options);
			return `${label}(${mem})`;
		}
		const type = inspectFn(this.type, options);
		const mem = inspectFn(this.member, options);
		return `${label}(${type}::${mem})`;
	}

	getKeyDeclaration(inline) {
		if (this.type == undefined) {
			if (inline) return "(**"
			return "(*\n"
		}
		if (inline) return `(*${this.type}:`
		return `(*${this.type}\n`
	}
}


class Doodad {
	constructor(obj) {
		this.obj = obj;
	}

	toObj() { return this.obj; }

	toString() { return this.obj.toString(); }

	[inspect.custom](depth, options, inspectFn) {
		const formatted = inspectFn(this.obj, options);
		const label = options.stylize('Doodad', 'special');
		if (formatted.includes('\n')) {
			return label + ' ' + formatted;
		}
		return label + '(' + formatted.slice(1, -1) + ')';
	}
}


// -------------------- Variable Declarations --------------------

let file; // String we're parsing
let chi; // Index of parsing (0 = first)
let ch; // String character the parser is observing
let ln; // Current line/row (1 = first) used for error message
let col; // Current column (1 = first) used for error messge
let depth; // Container nesting depth, 0 = root container, indentation expected = depth
let wasNewline;


// -------------------- Parse Functions --------------------


function parseFile(fileName) {
	file = fs.readFileSync(fileName, "utf8");
	chi = 0;
	depth = -1;
	ch = file[0];
	if (file.length < 1) return undefined;
	ln = 1;
	col = 1;
	switch (ch) {
		case "{": nextChar(); return parseObject();
		case "[": nextChar(); return parseArray();
		case "(": nextChar(); return parseMap();
		default: return parseDoodad();
	}
}


function parse(str) {
	file = str;
	i = 0;
	depth = -1;
	ch = file[0];
	if (file.length < 1) return undefined;
	ln = 1;
	col = 1;
	switch (ch) {
		case "{": nextChar(); return parseObject();
		case "[": nextChar(); return parseArray();
		case "(": nextChar(); return parseMap();
		default: return parseDoodad();
	}
}


// -------------------- Parse Object --------------------

function parseObject() {
	depth++;
	let temp;
	let finalObj = {};
	temp = parseObjectPair();
	while (temp[0]) {
		finalObj[temp[1]] = temp[2];
		if (wasNewline) temp = parseObjectPairWasNewline();
		else temp = parseObjectPair();
	}
	depth--; return finalObj;
}


function parseObjectPair() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === "}") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, file.slice(start, end), parseValue("Object")];
}


function parseObjectPairWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === "}") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, file.slice(start, end), parseValue("Object")];
}



// -------------------- Parse Doodad --------------------

function parseDoodad() {
	depth++;
	let temp;
	let finalObj = {};
	temp = parseDoodadPair();
	while (temp[0]) {
		finalObj[temp[1]] = temp[2];
		if (wasNewline) temp = parseDoodadPairWasNewline();
		else temp = parseDoodadPair();
	}
	depth--; return new Doodad(finalObj);
}


function parseDoodadPair() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false]; // End of file test
		tempCh = file[tempI];
	}
	if (tempCh === "|") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (chi < tempI) nextChar();
	nextChar();
	return [true, tempCh, parseValue(`Doodad (key is ${tempCh})`)];
}


function parseDoodadPairWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false]; // End of file test
		tempCh = file[tempI];
	}
	if (tempCh === "|") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	while (chi < tempI) nextChar();
	nextChar();
	return [true, tempCh, parseValue(`Doodad (key is ${tempCh})`)];
}



// -------------------- Parse Array --------------------

function parseArray() {
	depth++;
	let temp;
	let finalArray = [];
	temp = parseArrayItem();
	while (temp[0]) {
		finalArray.push(temp[1]);
		if (wasNewline) temp = parseArrayItemWasNewline();
		else temp = parseArrayItem();
	}
	depth--; return finalArray;
}


function parseArrayItem() { //
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false]; // End of file test
		tempCh = file[tempI];
	}
	if (tempCh === "]") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (chi < tempI) nextChar();
	return [true, parseValue("Array Item")];
}


function parseArrayItemWasNewline() { //
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false]; // End of file test
		tempCh = file[tempI];
	}
	if (tempCh === "]") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	while (chi < tempI) nextChar();
	return [true, parseValue("Array Item")];
}



// -------------------- Parse Map --------------------

function parseMap() {
	depth++;
	let temp;
	let finalMap = new Map();
	while (ch === "\n" || ch === "\t" || ch === " ") nextChar();
	switch (ch) {
		case null: return undefined;
		case ")":
			nextChar();
			depth--;
			return finalMap;
		case '"':
			nextChar();
			temp = parseMapPairStr();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairStrWasNewline();
				else temp = parseMapPairStr();
			} break;
		case ":":
			nextChar();
			temp = parseMapPairBool();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairBoolWasNewline();
				else temp = parseMapPairBool();
			} break;
		case "&":
			nextChar();
			temp = parseMapPairDate();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairDateWasNewline();
				else temp = parseMapPairDate();
			} break;
		case "@":
			nextChar();
			temp = parseMapPairKeybind();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairKeybindWasNewline();
				else temp = parseMapPairKeybind();
			} break;
		case "#":
			nextChar();
			temp = parseMapPairColor();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairColorWasNewline();
				else temp = parseMapPairColor();
			} break;
		case "=":
		case "/":
			nextChar();
			temp = parseMapPairLinCol();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairLinColWasNewline();
				else temp = parseMapPairLinCol();
			} break;
		case "*":
			nextChar();
			const start = chi;
			while (ch !== null && ch !== ":" && ch !== "\n" && ch !== "\t") nextChar();
			if (ch === null) return undefined;
			const enumType = file.slice(start, chi);
			nextChar();
			temp = parseMapPairEnum(enumType);
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairEnumWasNewline(enumType);
				else temp = parseMapPairEnum(enumType);
			} break;
		case ".":
		case "+":
		case "%":
		case "-":
			temp = parseMapPairNum();
			while (temp[0]) {
				finalMap.set(temp[1], temp[2]);
				if (wasNewline) temp = parseMapPairNumWasNewline();
				else temp = parseMapPairNum();
			} break;
		default:
			if (ch >= "0" && ch <= "9") {
				temp = parseMapPairNum();
				while (temp[0]) {
					finalMap.set(temp[1], temp[2]);
					if (wasNewline) temp = parseMapPairNumWasNewline();
					else temp = parseMapPairNum();
				}
			}
			else throw new LxonError("Unknown key type definition '" + ch + "'.");
			break;
	}
	depth--; return finalMap;
}



// -------------------- Parse Map String --------------------


function parseMapPairStr() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const str = parseStringKey();
	while (ch !== ":" && ch !== null) nextChar();
	nextChar()
	while (ch === " ") { nextChar(); }
	return [true, str, parseValue("String Map")];
}


function parseMapPairStrWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const str = parseStringKey();
	while (ch !== ":" && ch !== null) nextChar();
	nextChar()
	while (ch === " ") { nextChar(); }
	return [true, str, parseValue("String Map")];
}



// -------------------- Parse Map Number --------------------

function parseMapPairNum() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	if (tempCh === "%") { // Infinity
		while (ch !== ":" && ch !== null) nextChar();
		nextChar();
		while (ch === " ") nextChar();
		return [true, Infinity, parseValue("Number (%) Map")];
	}
	if (tempCh === "+" && file[tempI + 1] === "%") { // Positive infinity
		while (ch !== ":" && ch !== null) nextChar();
		nextChar();
		while (ch === " ") nextChar();
		return [true, Infinity, parseValue("Number (+%) Map")];
	}
	if (tempCh === "-" && file[tempI + 1] === "%") { // Negative infinity
		while (ch !== ":" && ch !== null) nextChar();
		nextChar();
		while (ch === " ") nextChar();
		return [true, -Infinity, parseValue("Number (-%) Map")];
	}
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") nextChar();
	return [true, Number(file.slice(start, end)), parseValue("Number Map")];
}


function parseMapPairNumWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) return [false]; // Checks depth if on a new line
	wasNewline = false;
	if (tempCh === "%") { // Infinity
		while (ch !== ":" && ch !== null) nextChar();
		nextChar();
		while (ch === " ") nextChar();
		return [true, Infinity, parseValue("Number (%) Map")];
	}
	if (tempCh === "+" && file[tempI + 1] === "%") { // Positive infinity
		while (ch !== ":" && ch !== null) nextChar();
		nextChar();
		while (ch === " ") nextChar();
		return [true, Infinity, parseValue("Number (+%) Map")];
	}
	if (tempCh === "-" && file[tempI + 1] === "%") { // Negative infinity
		while (ch !== ":" && ch !== null) nextChar();
		nextChar();
		while (ch === " ") nextChar();
		return [true, -Infinity, parseValue("Number (-%) Map")];
	}
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, Number(file.slice(start, end)), parseValue(`Number Map`)];
}



// -------------------- Parse Map Color SRGB --------------------

function parseMapPairColor() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, ColorSRGB.fromHex(file.slice(start, end)), parseValue("SRGB Color Map")];
}


function parseMapPairColorWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) return [false]; // Checks depth if on a new line
	wasNewline = false;
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, ColorSRGB.fromHex(file.slice(start, end)), parseValue("SRGB Color Map")];
}



// -------------------- Parse Map Linear Color --------------------

function parseMapPairLinCol() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, LinearColor.fromString(file.slice(start, end)), parseValue("Linear Color Map")];
}


function parseMapPairLinColWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) return [false]; // Checks depth if on a new line
	wasNewline = false;
	let start = chi + thisDepth;
	while (ch !== ":" && ch !== null) nextChar();
	let end = chi;
	nextChar();
	while (ch === " ") { nextChar(); }
	return [true, LinearColor.fromString(file.slice(start, end)), parseValue("Linear Color Map")];
}



// -------------------- Parse Map Boolean --------------------

function parseMapPairBool() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	if (ch === "$") { // True
		nextChar();
		while (ch === " " || ch === ":") nextChar();
		return [true, true, parseValue("Bool ($) Map")];
	}
	if (ch === "!") { // False
		nextChar();
		while (ch === " " || ch === ":") nextChar();
		return [true, false, parseValue("Bool (!) Map")];
	}
	if (ch === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (ch === null) return [false]; // End of file test again (necessary)
	throw new LxonError("Invalid boolean key for Map, expecting either '$' or '!'.");
}


function parseMapPairBoolWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	if (ch === "$") { // True
		nextChar();
		while (ch === " " || ch === ":") nextChar();
		return [true, true, parseValue("Bool ($) Map")];
	}
	if (ch === "!") { // False
		nextChar();
		while (ch === " " || ch === ":") nextChar();
		return [true, false, parseValue("Bool (!) Map")];
	}
	if (ch === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (ch === null) return [false]; // End of file test again (necessary)
	throw new LxonError("Invalid boolean key for Map, expecting either '$' or '!'.");
}


// -------------------- Parse Map Date --------------------

function parseMapPairDate() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") { nextChar(); } // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const date = parseDate();
	while (ch !== ":" && ch !== null) nextChar();
	while (ch === ":") nextChar();
	while (ch === " ") { nextChar(); }
	return [true, date, parseValue("Date Map")];
}


function parseMapPairDateWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	wasNewline = false;
	const date = parseDate();
	while (ch !== ":" && ch !== null) nextChar();
	while (ch === ":") nextChar();
	while (ch === " ") { nextChar(); }
	return [true, date, parseValue("Date Map")];
}



// -------------------- Parse Map Keybind --------------------

function parseMapPairKeybind() {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const str = parseStringKey();
	while (ch !== ":" && ch !== null) nextChar();
	nextChar()
	while (ch === " ") { nextChar(); }
	return [true, Symbol.for(str), parseValue("Keybind Map")];
}


function parseMapPairKeybindWasNewline() {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const str = parseStringKey();
	while (ch !== ":" && ch !== null) nextChar();
	nextChar()
	while (ch === " ") { nextChar(); }
	return [true, Symbol.for(str), parseValue("Keybind Map")];
}



// -------------------- Parse Map Enum --------------------

function parseMapPairEnum(enumType) {
	let thisDepth = 0;
	let newline = false;
	while (ch === " ") nextChar();  // Skips all spaces
	while (ch === "\n") { nextChar(); newline = true; } // Skips all newlines
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth && newline) { wasNewline = true; return [false]; } // Checks depth if on a new line
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const str = parseStringKey();
	while (ch !== ":" && ch !== null) nextChar();
	nextChar()
	while (ch === " ") { nextChar(); }
	return [true, new Enum(enumType, str), parseValue("Enum Map")];
}


function parseMapPairEnumWasNewline(enumType) {
	let thisDepth = 0;
	let tempI = chi;
	let tempCh = ch;
	while (tempCh === "\t" || tempCh === " ") { // Determines depth
		thisDepth++;
		tempI++;
		if (tempI > file.length - 1) return [false];
		tempCh = file[tempI];
	}
	if (tempCh === ")") { nextChar(); return [false]; } // Checks for terminator symbol
	if (tempCh === null) return [false]; // End of file test again (necessary)
	if (thisDepth < depth) { return [false]; } // Checks depth if on a new line
	wasNewline = false;
	while (ch === "\t" || ch === " ") nextChar();  // Skips empty
	const str = parseStringKey();
	while (ch !== ":" && ch !== null) nextChar();
	nextChar()
	while (ch === " ") { nextChar(); }
	return [true, new Enum(enumType, str), parseValue("Enum Map")];
}



// -------------------- Parse Value Switch --------------------


function parseValue(container) {
	switch (ch) {
		case null:
			return undefined;
		case '"':
			nextChar(); return parseStringFull();
		case '`':
			nextChar(); return parseString();
		case '^':
			nextChar(); return parseString();
		case "'":
			nextChar(); if (ch === null) return undefined; const char = ch; nextChar(); return char;
		case "!":
			nextChar(); return false;
		case "~":
			nextChar(); return null;
		case "_":
			nextChar(); return undefined;
		case "?":
			nextChar(); return parseBinary();
		case "&":
			nextChar(); return parseDate();
		case "$":
			nextChar(); return parseMonetary();
		case "@":
			nextChar(); return Symbol.for(parseText());
		case "*":
			nextChar(); return parseEnum();
		case "+":
			nextChar(); return parseNumber();
		case "-":
			nextChar(); return -parseNumber();
		case "{":
			nextChar(); return parseObject();
		case "\n":
			nextChar(); return parseObject();
		case "[":
			nextChar(); return parseArray();
		case "(":
			nextChar(); return parseMap();
		case "#":
			nextChar(); return parseColorSRGB(false, false);
		case "=":
			nextChar(); return parseColorSRGB(true, false);
		case ";":
			nextChar();
			if (ch === "=") {
				nextChar(); return parseColorSRGB(true, true);
			}
			parseColorSRGB(false, true);
		case "/":
			nextChar();
			const code = parseColorCode();
			return parseColorProfiled(code[0], code[1], code[2]);
		default:
			if (ch >= "0" && ch <= "9") return parseNumber();
			if (ch === ".") return parseNumber();
			return parseDoodad(); // Catch all exception
	}
}



// -------------------- Parse Values --------------------

function parseStringFull() {
	const out = [];
	while (ch !== "\n" && ch !== null) {
		if (ch === "\\") {
			nextChar();
			if (ch === null) return out.join("");
			switch (ch) {
				case "n": out.push("\n"); break;
				case "r": out.push("\r"); break;
				case "t": out.push("\t"); break;
				case "s": out.push(" "); break;
				default: out.push(ch);
			}
			nextChar();
		} else {
			out.push(ch);
			nextChar();
		}
	}
	return out.join("");
}


function parseString() {
	const out = [];
	if (ch === "~" && file[chi + 1] === "\n" || file[chi + 1] === "\r") return parseStringMultiline();
	while (ch !== "`" && ch !== "^" && ch !== null && ch !== "\n") {
		if (ch === "\\") {
			nextChar();
			if (ch === null || ch === "\n") return out.join("");
			switch (ch) {
				case "n": out.push("\n"); break;
				case "r": out.push("\r"); break;
				case "t": out.push("\t"); break;
				case "s": out.push(" "); break;
				default: out.push(ch);
			}
			nextChar();
		} else {
			out.push(ch);
			nextChar();
		}
	}
	if (ch !== "^") nextChar();
	return out.join("");
}


function parseStringMultiline() {
	nextChar();
	nextChar();
	depth++;
	let str = [];
	let thisDepth;
	let tempI = chi;
	let tempCh = ch;
	while (true) {
		thisDepth = 0;
		while (tempCh === "\t" && thisDepth < depth) { // Determines depth
			thisDepth++;
			tempI++;
			if (tempI > file.length - 1) {
				chi = tempI;
				ch = file[tempI];
				depth--;
				return str.join("\n");
			}
			tempCh = file[tempI];
		}
		if (tempCh === "\n") {
			tempI++;
			tempCh = file[tempI];
			if (tempCh === "\r") {
				tempI++;
				tempCh = file[tempI];
			}
			str.push("");
		}
		else if (tempCh === "\r") {
			tempI++;
			tempCh = file[tempI];
			if (tempCh === "\n") {
				tempI++;
				tempCh = file[tempI];
			}
			str.push("");
		}
		else {
			if (tempCh === null || thisDepth < depth) {
				chi = tempI;
				ch = file[tempI];
				depth--;
				return str.join("\n");
			}
			const start = tempI;
			while (tempCh !== "\n" && tempCh !== "\r") {
				tempI++;
				tempCh = file[tempI];
				if (tempI > file.length - 1) {
					chi = tempI;
					ch = file[tempI];
					depth--;
					return str.join("\n");
				}
			}
			str.push(file.slice(start, tempI));
			if (tempCh === "\n") {
				tempI++;
				tempCh = file[tempI];
				if (tempCh === "\r") {
					tempI++;
					tempCh = file[tempI];
				}
			}
			else if (tempCh === "\r") {
				tempI++;
				tempCh = file[tempI];
				if (tempCh === "\n") {
					tempI++;
					tempCh = file[tempI];
				}
			}
		}
	}
}


function parseStringKey() {
	const out = [];
	while (ch !== ":" && ch !== null) {
		if (ch === "\\") {
			nextChar();
			if (ch === null) return out.join("");
			switch (ch) {
				case "n": out.push("\n"); break;
				case "r": out.push("\r"); break;
				case "t": out.push("\t"); break;
				case "s": out.push(" "); break;
				default: out.push(ch);
			}
			nextChar();
		} else {
			out.push(ch);
			nextChar();
		}
	}
	return out.join("");
}


function parseNumber() {
	const start = chi;
	if (ch === null) return NaN;
	if (ch === "%") { nextChar(); return Infinity; }
	while (ch >= "0" && ch <= "9" && ch !== null) { nextChar(); }
	if (ch === ".") {
		nextChar();
		while (ch >= "0" && ch <= "9" && ch !== null) { nextChar(); }
	}
	if (ch === "e" || ch === "E") {
		const eStart = chi;
		nextChar();
		if (ch === "+" || ch === "-") nextChar();
		const digitsStart = chi;
		while (ch >= "0" && ch <= "9" && ch !== null) { nextChar(); }
		if (chi === digitsStart) {
			chi = eStart;
			ch = file[chi] ?? null;
		}
	}
	if (start === chi) return NaN;
	return Number(file.slice(start, chi));
}



function parseBinary() {
	let out = [];
	let byte = 0;
	let high = true;
	let c = file.charCodeAt(chi);
	while (true) {
		while (ch === " ") { nextChar(); c = file.charCodeAt(chi); }
		if (ch === "`") { nextChar(); return new Uint8Array(out); }
		if (!((c >= 48 && c <= 57) || (c >= 97 && c <= 102))) break;
		let v = c - 48 - ((c > 57) * 39);
		if (high) {
			byte = v << 4;
			high = false;
		} else {
			out.push(byte | v);
			high = true;
		}
		nextChar();
		c = file.charCodeAt(chi);
	}
	return new Uint8Array(out);
}


function parseText() {
	const out = [];
	while (
		ch !== "`" && ch !== "^" && ch !== "\n" && ch !== null &&
		ch !== "&" && ch !== "$" && ch !== "@" && ch !== "#" &&
		ch !== "=" && ch !== "/" && ch !== "*" && ch !== "?") {
		if (ch === "\\") {
			nextChar();
			if (ch === null) return out.join("");
			switch (ch) {
				case "n": out.push("\n"); break;
				case "r": out.push("\r"); break;
				case "t": out.push("\t"); break;
				case "s": out.push(" "); break;
				default: out.push(ch);
			}
			nextChar();
		} else {
			out.push(ch);
			nextChar();
		}
	}
	if (ch === "`") nextChar();
	return out.join("");
}


function parseEnum() {
	if (ch === "*") {
		const member = parseText();
		return new Enum(member);
	}
	const start = chi;
	while (ch !== null && ch !== ":" && ch !== "\n") nextChar();
	if (ch === null || ch === "\n") throw new Error("Enum value requires member.");
	const end = chi;
	nextChar();
	if (ch === null) throw new Error("Enum value requires member.");
	const member = parseText();
	return new Enum(member, file.slice(start, end));
}


function parseColorSRGB(linear, deep) {
	if (deep) {
		let col = [0, 0, 0, 1];
		for (let i = 0; i < 4; i++) {
			if (ch === " ") nextChar();
			if (ch === null) return new ColorSRGB(col[0], col[1], col[2], col[3], linear, true);
			if (ch === "_") nextChar();
			else if ((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f")) {
				col[i] = parseInt(file.slice(chi, chi + 4), 16) / 65535;
				nextChar(); nextChar(); nextChar(); nextChar();
			}
			else {
				if (ch === "`") nextChar();
				return new ColorSRGB(col[0], col[1], col[2], col[3], linear, true);
			}
		}
		return new ColorSRGB(col[0], col[1], col[2], col[3], linear, true);
	}
	nextChar();
	if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorSRGB(0, 0, 0, 1, linear);
	const r = parseInt(file.slice(chi, chi + 2), 16) / 255;
	nextChar(); nextChar();
	if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorSRGB(r, 0, 0, 1, linear);
	const g = parseInt(file.slice(chi, chi + 2), 16) / 255;
	nextChar(); nextChar();
	if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorSRGB(r, g, 0, 1, linear);
	const b = parseInt(file.slice(chi, chi + 2), 16) / 255;
	nextChar(); nextChar();
	if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorSRGB(r, g, b, 1, linear);
	const a = parseInt(file.slice(chi, chi + 2), 16) / 255;
	nextChar(); nextChar();
	return new ColorSRGB(r, g, b, a, linear);
}


const profColorCodeTerminators = new Set([
	".", "-", ",", "<", ":", ">", ";", "=", "'", "^"
]);

const profColorTermPrecision = {
	".": 8,
	"-": 8,
	",": 10,
	"<": 10,
	":": 12,
	">": 12,
	";": 16,
	"=": 16,
	"'": 0,
	"^": 0
}

const profColorTermLinear = {
	".": false,
	"-": true,
	",": false,
	"<": true,
	":": false,
	">": true,
	";": false,
	"=": true,
	"'": false,
	"^": true
}

function parseColorCode() {
	if (profColorCodeTerminators.has(ch)) throw new LxonError("Profiled color space cannot be empty.");
	if (ch >= "*" && ch <= "9") {
		nextChar(); nextChar();
		return [file[chi - 2], profColorTermPrecision[file[chi - 1]], profColorTermLinear[file[chi - 1]]];
	}
	const start = chi;
	while (ch !== null && !profColorCodeTerminators.has(ch)) nextChar();
	if (ch === null) return undefined;
	nextChar();
	return [file.slice(start, chi - 1), profColorTermPrecision[file[chi - 1]], profColorTermLinear[file[chi - 1]]];
}


function parseColorProfiled(space, precision, linear) {
	switch (precision) {
		case 0: {
			const arr = parseArray();
			switch (arr.length) {
				case 0: return new ColorProfiled(0, 0, 0, 1, space, 0, linear);
				case 1: {
					if (typeof arr[0] !== "number") throw new LxonError("First array element (red channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], 0, 0, 1, space, 0, linear);
				}
				case 2: {
					if (typeof arr[0] !== "number") throw new LxonError("First array element (red channel) must be a number when reading infinite precision color.");
					if (typeof arr[1] !== "number") throw new LxonError("Second array element (green channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], arr[1], 0, 1, space, 0, linear);
				}
				case 3: {
					if (typeof arr[0] !== "number") throw new LxonError("First array element (red channel) must be a number when reading infinite precision color.");
					if (typeof arr[1] !== "number") throw new LxonError("Second array element (green channel) must be a number when reading infinite precision color.");
					if (typeof arr[2] !== "number") throw new LxonError("Third array element (blue channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], arr[1], arr[2], 1, space, 0, linear);
				}
				case 4: {
					if (typeof arr[0] !== "number") throw new LxonError("First array element (red channel) must be a number when reading infinite precision color.");
					if (typeof arr[1] !== "number") throw new LxonError("Second array element (green channel) must be a number when reading infinite precision color.");
					if (typeof arr[2] !== "number") throw new LxonError("Third array element (blue channel) must be a number when reading infinite precision color.");
					if (typeof arr[3] !== "number") throw new LxonError("Fourth array element (alpha channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], arr[1], arr[2], arr[3], space, 0, linear);
				}
				default:
					throw new LxonError("Array cannot have over 4 elements when reading infinite precision color.");
			}
		}
		case 8: {
			if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorProfiled(1, 0, 0, 1, space, 8, linear);
			const r = parseInt(file.slice(chi, chi + 2), 16) / 255;
			nextChar(); nextChar();
			if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorProfiled(r, 0, 0, 1, space, 8, linear);
			const g = parseInt(file.slice(chi, chi + 2), 16) / 255;
			nextChar(); nextChar();
			if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorProfiled(r, g, 0, 1, space, 8, linear);
			const b = parseInt(file.slice(chi, chi + 2), 16) / 255;
			nextChar(); nextChar();
			if (ch === null || !((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f"))) return new ColorProfiled(r, g, b, 1, space, 8, linear);
			const a = parseInt(file.slice(chi, chi + 2), 16) / 255;
			nextChar(); nextChar();
			return new ColorProfiled(r, g, b, a, space, 8, linear);
		}
		case 10: {
			let col = [0, 0, 0, 1];
			for (let i = 0; i < 4; i++) {
				if (ch === " ") nextChar();
				if (ch === null) return new ColorProfiled(col[0], col[1], col[2], col[3], space, 10, linear);
				if (ch === "_") nextChar();
				else if ((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f")) {
					col[i] = Math.min(parseInt(file.slice(chi, chi + 3), 16) / 1023, 1);
					nextChar(); nextChar(); nextChar();
				}
				else {
					if (ch === "`") nextChar();
					return new ColorProfiled(col[0], col[1], col[2], col[3], space, 10, linear);
				}
			}
			return new ColorProfiled(col[0], col[1], col[2], col[3], space, 10, linear);
		}
		case 12: {
			let col = [0, 0, 0, 1];
			for (let i = 0; i < 4; i++) {
				if (ch === " ") nextChar();
				if (ch === null) return new ColorProfiled(col[0], col[1], col[2], col[3], space, 12, linear);
				if (ch === "_") nextChar();
				else if ((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f")) {
					col[i] = parseInt(file.slice(chi, chi + 3), 16) / 4095;
					nextChar(); nextChar(); nextChar();
				}
				else {
					if (ch === "`") nextChar();
					return new ColorProfiled(col[0], col[1], col[2], col[3], space, 12, linear);
				}
			}
			return new ColorProfiled(col[0], col[1], col[2], col[3], space, 12, linear);
		}
		case 16: {
			let col = [0, 0, 0, 1];
			for (let i = 0; i < 4; i++) {
				if (ch === " ") nextChar();
				if (ch === null) return new ColorProfiled(col[0], col[1], col[2], col[3], space, 16, linear);
				if (ch === "_") nextChar();
				else if ((ch >= "0" && ch <= "9") || (ch >= "a" && ch <= "f")) {
					col[i] = parseInt(file.slice(chi, chi + 4), 16) / 65535;
					nextChar(); nextChar(); nextChar(); nextChar();
				}
				else {
					if (ch === "`") nextChar();
					return new ColorProfiled(col[0], col[1], col[2], col[3], space, 16, linear);
				}
			}
			return new ColorProfiled(col[0], col[1], col[2], col[3], space, 16, linear);
		}
		default: throw new LxonError("Invalid color code precision when reading profiled color. This is a pretty serious error you should never see this under any circumstance, the parser was likely modified.");
	}
}


function parseMonetary() {
	if (ch === " " || ch === "\n" || ch === "$" || ch === "!" || ch === null) {
		nextChar();
		return true;
	}
	const start = chi;
	if (ch < "0" || ch > "9") {
		while (ch !== "." && ch !== null) nextChar();
	}
	const end = chi;
	if (start == end) {
		let number = 0n;
		let decimal = 0;
		while (ch >= "0" && ch <= "9" && ch !== null) {
			number = number * 10n + BigInt(ch);
			nextChar();
		}
		if (ch === ".") {
			nextChar();
			while (ch >= "0" && ch <= "9" && ch !== null) {
				number = number * 10n + BigInt(ch);
				nextChar();
				decimal++;
			}
		}
		return new Monetary(decimal, number);
	}
	nextChar();
	let number = 0n;
	while (ch >= "0" && ch <= "9" && ch !== null) {
		number = number * 10n + BigInt(ch);
		nextChar();
	}
	return new Monetary(file.slice(start, end), number);
}


function parseDate() {
	let year = 1000;
	let month = 1;
	let day = 1;
	let hour = 0;
	let min = 0;
	let sec = 0;
	let ms = 0;

	if (ch >= "0" && ch <= "9") {
		year = 0;
		let len = 0;
		while (ch >= "0" && ch <= "9" && ch !== null) {
			year = Number(ch) + year * 10;
			nextChar();
			len++;
		}
		if (len > 11) return new Date(year);
		if (len > 7) return new Date(year * 1000);
		if (len < 3) year += 2000;
		if (ch === "-" || ch === "W") {
			if (ch === "-") nextChar();
			if (ch === "W") {
				nextChar();
				if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid first digit for the week when reading Date value.");
				let week = Number(ch);
				nextChar();
				if (ch >= "0" && ch <= "9" && ch !== null) {
					week = Number(ch) + week * 10;
					nextChar();
				}
				let dayOf = 1;
				if (ch === "-") {
					nextChar();
					if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid day of the week when reading Date value.");
					dayOf = Number(ch);
				}
				const jan4 = new Date(Date.UTC(year, 0, 4));
				const jan4Day = jan4.getUTCDay() || 7;
				const days = (week - 1) * 7 + dayOf - jan4Day;
				day = 4 + days;
				nextChar();
			}
			else {
				if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid first digit for the month when reading Date value.");
				month = Number(ch);
				nextChar();
				if (ch >= "0" && ch <= "9" && ch !== null) {
					month = Number(ch) + month * 10;
					nextChar();
				}
				if (ch === "-") {
					nextChar();
					if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid first digit for the day when reading Date value.");
					day = Number(ch);
					nextChar();
					if (ch >= "0" && ch <= "9" && ch !== null) {
						day = Number(ch) + day * 10;
						nextChar();
					}
				}
			}
		}
	}
	if (ch === "T") {
		// Hour
		nextChar();
		if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid first digit for the hour when reading Date value.");
		hour += Number(ch);
		nextChar();
		if (ch >= "0" && ch <= "9" && ch !== null) {
			hour = Number(ch) + hour * 10;
			nextChar();
		}
		if (ch === ":") {
			// Minute
			nextChar();
			if (ch < "0" || ch > "9" || ch === null) return new Date(Date.UTC(year, month - 1, day, hour, 0, 0, 0))
			min += Number(ch);
			nextChar();
			if (ch >= "0" && ch <= "9" && ch !== null) {
				min = Number(ch) + min * 10;
				nextChar();
			}
			if (ch === ":") {
				// Second
				nextChar();
				if (ch < "0" || ch > "9" || ch === null) return new Date(Date.UTC(year, month - 1, day, hour, min, 0, 0))
				sec += Number(ch);
				nextChar();
				if (ch >= "0" && ch <= "9" && ch !== null) {
					sec = Number(ch) + sec * 10;
					nextChar();
				}
				if (ch === ".") {
					// Millisecond
					nextChar();
					if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid first digit for the milliseconds when reading Date value.");
					ms += Number(ch) * 100;
					nextChar();
					if (ch >= "0" && ch <= "9" && ch !== null) {
						ms += Number(ch) * 10;
						nextChar();
						if (ch >= "0" && ch <= "9" && ch !== null) {
							ms += Number(ch);
							nextChar();
						}
					}
				}
			}
		}
	}
	if (ch === "+" || ch === "-") {
		let offsetMultiplier = 1;
		let offsetMin = 0;
		if (ch === "-") offsetMultiplier = -1;
		nextChar();
		if (ch < "0" || ch > "9" || ch === null) throw new LxonError("Invalid first digit for the hour offset when reading Date value.");
		let offsetHour = Number(ch);
		nextChar();
		if (ch >= "0" && ch <= "9" && ch !== null) {
			offsetHour = Number(ch) + offsetHour * 10;
			nextChar();
		}
		if (ch === ":") {
			nextChar();
			if (ch >= "0" && ch <= "9" && ch !== null) {
				offsetMin += Number(ch) * 10;
				nextChar();
				if (ch >= "0" && ch <= "9" && ch !== null) {
					offsetMin += Number(ch);
					nextChar();
				}
			}
		}
		hour += offsetHour * offsetMultiplier;
		min += offsetMin * offsetMultiplier;
	}
	else if (ch === "Z") {
		nextChar();
	}
	return new Date(Date.UTC(year, month - 1, day, hour, min, sec, ms));
}



// -------------------- Next Character --------------------

function nextChar() {
	chi++;
	col++;
	if (chi >= file.length) { ch = null; return; }
	ch = file[chi];
	if (ch === "\n" || ch === "\r") {
		let tempI = chi;
		let tempCh = "\n";
		let tempTempI;
		let tempTempCh;
		while (true) {
			col = 1; ln++;
			while (tempCh === "\n" || tempCh === "\r") { // Skips empty newlines
				tempI++;
				tempCh = file[tempI];
			}
			tempTempI = tempI;
			tempTempCh = tempCh;
			while (tempTempCh === "\t") { // Tests skipping tabs on newline
				tempTempI++;
				tempTempCh = file[tempTempI];
			}
			if (tempTempCh === "\n" || tempTempCh === "\r") { // If a line has only tabs, skips the line
				tempCh = tempTempCh;
				tempI = tempTempI;
				continue;
			}
			if (tempTempI >= file.length) { // Deal with end of file
				chi = tempI;
				ch = null;
				return;
			}
			if (tempTempCh === "#") { // If a line's first non-tab character is a #, then it's a comment
				tempCh = tempTempCh;
				tempI = tempTempI;
				while (tempCh !== "\n" && tempCh !== "\r") {
					tempI++;
					if (tempI < file.length) tempCh = file[tempI];
					else { // Deal with end of file
						chi = tempI;
						ch = null;
						return;
					}
				}
			}
			if (tempTempCh === " ") { // If a line's first non-tab character is a space
				ch = tempTempCh;
				chi = tempTempI;
				throw new LxonError("Space indentation not supported, use real tab characters instead.");
			}
			else { // Exit loop when new non-empty non-comment line is found
				chi = tempI - 1;
				ch = "\n";
				return;
			}
		}
	}
}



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



/* -------------------- EXPORTS --------------------
 * 
 * Reminder to read the Notice at the top of the file
 * It is legally significant and should not be ignored
 */

export default { parse, parseFile, stringify, stringifyFile, stringifyInline, stringifyFileInline, ColorSRGB, ColorProfiled, Enum, Doodad };

