/**
 * @file parser.js
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * Licensed under the LXON Developer License (https://lxon.lebbex.com/license).
 * See the LICENSE file for the full notice.
 */

import fs from "fs";

import { ColorSRGB, ColorProfiled } from "./color.js";
import { Monetary } from "./numerics.js";
import { Enum, Doodad } from "./types.js";



class ParseError extends Error {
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
		this.name = "ParseError";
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
			else throw new ParseError("Unknown key type definition '" + ch + "'.");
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
	throw new ParseError("Invalid boolean key for Map, expecting either '$' or '!'.");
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
	throw new ParseError("Invalid boolean key for Map, expecting either '$' or '!'.");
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
	if (profColorCodeTerminators.has(ch)) throw new ParseError("Profiled color space cannot be empty.");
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
					if (typeof arr[0] !== "number") throw new ParseError("First array element (red channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], 0, 0, 1, space, 0, linear);
				}
				case 2: {
					if (typeof arr[0] !== "number") throw new ParseError("First array element (red channel) must be a number when reading infinite precision color.");
					if (typeof arr[1] !== "number") throw new ParseError("Second array element (green channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], arr[1], 0, 1, space, 0, linear);
				}
				case 3: {
					if (typeof arr[0] !== "number") throw new ParseError("First array element (red channel) must be a number when reading infinite precision color.");
					if (typeof arr[1] !== "number") throw new ParseError("Second array element (green channel) must be a number when reading infinite precision color.");
					if (typeof arr[2] !== "number") throw new ParseError("Third array element (blue channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], arr[1], arr[2], 1, space, 0, linear);
				}
				case 4: {
					if (typeof arr[0] !== "number") throw new ParseError("First array element (red channel) must be a number when reading infinite precision color.");
					if (typeof arr[1] !== "number") throw new ParseError("Second array element (green channel) must be a number when reading infinite precision color.");
					if (typeof arr[2] !== "number") throw new ParseError("Third array element (blue channel) must be a number when reading infinite precision color.");
					if (typeof arr[3] !== "number") throw new ParseError("Fourth array element (alpha channel) must be a number when reading infinite precision color.");
					return new ColorProfiled(arr[0], arr[1], arr[2], arr[3], space, 0, linear);
				}
				default:
					throw new ParseError("Array cannot have over 4 elements when reading infinite precision color.");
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
		default: throw new ParseError("Invalid color code precision when reading profiled color. This is a pretty serious error you should never see this under any circumstance, the parser was likely modified.");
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
				if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid first digit for the week when reading Date value.");
				let week = Number(ch);
				nextChar();
				if (ch >= "0" && ch <= "9" && ch !== null) {
					week = Number(ch) + week * 10;
					nextChar();
				}
				let dayOf = 1;
				if (ch === "-") {
					nextChar();
					if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid day of the week when reading Date value.");
					dayOf = Number(ch);
				}
				const jan4 = new Date(Date.UTC(year, 0, 4));
				const jan4Day = jan4.getUTCDay() || 7;
				const days = (week - 1) * 7 + dayOf - jan4Day;
				day = 4 + days;
				nextChar();
			}
			else {
				if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid first digit for the month when reading Date value.");
				month = Number(ch);
				nextChar();
				if (ch >= "0" && ch <= "9" && ch !== null) {
					month = Number(ch) + month * 10;
					nextChar();
				}
				if (ch === "-") {
					nextChar();
					if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid first digit for the day when reading Date value.");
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
		if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid first digit for the hour when reading Date value.");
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
					if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid first digit for the milliseconds when reading Date value.");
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
		if (ch < "0" || ch > "9" || ch === null) throw new ParseError("Invalid first digit for the hour offset when reading Date value.");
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
				throw new ParseError("Space indentation not supported, use real tab characters instead.");
			}
			else { // Exit loop when new non-empty non-comment line is found
				chi = tempI - 1;
				ch = "\n";
				return;
			}
		}
	}
}



export { parse, parseFile, ParseError };