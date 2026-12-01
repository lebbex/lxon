/**
 * @file types.js
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * Licensed under the LXON Developer License (https://lxon.lebbex.com/license).
 * See the LICENSE file for the full notice.
 */

import { inspect } from "util";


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


export { Enum, Doodad };