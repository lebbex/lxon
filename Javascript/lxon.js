/**
 * @file lxon.js
 * @description Official JavaScript reference parser and stringifier for LXON.
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * 
 * Licensed under the LXON Developer License.
 * The full license is published at https://lxon.lebbex.com/license
 * See the LICENSE file for the full notice.
 * 
 * Under Section 12 of the license, the version that applies to a product
 * depends on its release date. Check the live page before releasing any
 * new or modified product.
 * 
 * Contact: lxon@lebbex.com
 */


import { ColorSRGB, ColorProfiled } from "./color.js";
import { Enum, Doodad } from "./types.js";
import { parse, parseFile } from "./parse.js";
import { stringify, stringifyFile, stringifyInline, stringifyFileInline } from "./stringify.js";



/* -------------------- EXPORTS --------------------
 * 
 * Reminder to read the Notice at the top of the file
 * It is legally significant and should not be ignored
 */

export default { parse, parseFile, stringify, stringifyFile, stringifyInline, stringifyFileInline, ColorSRGB, ColorProfiled, Enum, Doodad };