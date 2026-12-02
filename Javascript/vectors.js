/**
 * @file types.js
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * Licensed under the LXON Developer License (https://lxon.lebbex.com/license).
 * See the LICENSE file for the full notice.
 */

import { inspect } from "util";



class Vector {
	constructor(obj) {
		this.obj = obj;
	}

	toObj() { return this.obj; }

	toString() { return this.obj.toString(); }

	[inspect.custom](depth, options, inspectFn) {
		const formatted = inspectFn(this.obj, options);
		const label = options.stylize('Vec', 'special');
		if (formatted.includes('\n')) {
			return label + ' ' + formatted;
		}
		return label + '(' + formatted.slice(1, -1) + ')';
	}
}


export { Vector };