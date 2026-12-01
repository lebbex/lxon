/**
 * @file colors.js
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * Licensed under the LXON Developer License (https://lxon.lebbex.com/license).
 * See the LICENSE file for the full notice.
 */

import { inspect } from "util"


/**
 * Represents a sRGB color value, optionally in linear light and/or
 * "deep" (16-bit-per-channel) precision.
 */
class ColorSRGB {
    /**
     * @param {number} [r=0] - Red channel, 0–1.
     * @param {number} [g=0] - Green channel, 0–1.
     * @param {number} [b=0] - Blue channel, 0–1.
     * @param {number} [a=1] - Alpha channel, 0–1.
     * @param {boolean} [linear=false] - Whether values are linear light.
     * @param {boolean} [deep=false] - Whether to use 16-bit precision over the regular 8-bit.
     */
    constructor(r = 0, g = 0, b = 0, a = 1, linear = false, deep = false) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
        this.linear = linear;
        this.deep = deep;
    }

    /**
    * Serializes this color's channels to a hex string.
    *
    * In "deep" mode (16 bits per channel), each channel is a 4-digit hex
    * segment, segments are space-separated, and a channel that is exactly
    * 0 is written as `_` instead of `0000` (LXON's shorthand for zero).
    * In normal mode (8 bits per channel), channels are 2-digit hex and
    * concatenated with no separator, matching typical `#rrggbb` styling.
    * In both modes, the alpha channel is omitted entirely when it's 1
    * (fully opaque), since that's the default.
    *
    * @returns {string} The hex-encoded channel string, without a leading
    *   type marker (`#`, `=`, `;`, etc. are added by `toString()`).
    */
    toHex() {
        if (this.deep) {
            const r = this.r == 0 ? "_" : Math.round(this.r * 65535).toString(16).padStart(4, "0");
            const g = this.g == 0 ? "_" : Math.round(this.g * 65535).toString(16).padStart(4, "0");
            const b = this.b == 0 ? "_" : Math.round(this.b * 65535).toString(16).padStart(4, "0");
            const a = Math.round(this.a * 65535).toString(16).padStart(4, "0");
            return this.a === 1 ? r + " " + g + " " + b : r + " " + g + " " + b + " " + a;
        }
        else {
            const r = Math.round(this.r * 255).toString(16).padStart(2, "0");
            const g = Math.round(this.g * 255).toString(16).padStart(2, "0");
            const b = Math.round(this.b * 255).toString(16).padStart(2, "0");
            const a = Math.round(this.a * 255).toString(16).padStart(2, "0");
            return this.a === 1 ? r + g + b : r + g + b + a;
        }
    }

    /**
    * Serializes this color to its full LXON literal form, choosing the
    * correct type-marker prefix based on {@link ColorSRGB#linear} and
    * {@link ColorSRGB#deep}:
    *
    * - `#rrggbb`   — standard sRGB, 8-bit
    * - `=rrggbb`   — linear-light sRGB, 8-bit
    * - `;rrrr gggg bbbb` — standard sRGB, deep (16-bit)
    * - `;=rrrr gggg bbbb` — linear-light sRGB, deep (16-bit)
    *
    * @returns {string} The full LXON color literal, including its prefix.
    */
    toString() {
        if (this.linear) {
            if (this.deep) return ";=" + this.toHex();
            return "=" + this.toHex();
        }
        if (this.deep) return ";" + this.toHex();
        return "#" + this.toHex();
    }

    [inspect.custom](depth, options) {
        if (this.linear) {
            if (this.deep) {
                const prefix = options.stylize('LD', 'undefined');
                const label = options.stylize('SRGB', 'special');
                const hex = options.stylize(this.toHex(), 'string');
                return `${prefix}${label}(${hex})`;
            }
            const prefix = options.stylize('L', 'undefined');
            const label = options.stylize('SRGB', 'special');
            const hex = options.stylize(this.toHex(), 'string');
            return `${prefix}${label}(${hex})`;
        }
        if (this.deep) {
            const prefix = options.stylize('D', 'undefined');
            const label = options.stylize('SRGB', 'special');
            const hex = options.stylize(this.toHex(), 'string');
            return `${prefix}${label}(${hex})`;
        }
        const label = options.stylize('SRGB', 'special');
        const hex = options.stylize(this.toHex(), 'string');
        return `${label}(${hex})`;
    }

    /**
    * Converts this color to linear light, applying a gamma decode
    * (raise each channel to the power of 2.2). If the color is already
    * linear, returns `this` unchanged rather than a new instance.
    * @returns {ColorSRGB} A linear-light copy of this color, or `this`
    *   if it's already linear.
    */
    toLinear() {
        if (linear) return this;
        return new ColorSRGB(
            Math.pow(this.r, 2.2),
            Math.pow(this.g, 2.2),
            Math.pow(this.b, 2.2),
            this.a, true, this.deep
        );
    }

    /**
    * Converts this color out of linear light to standard sRGB gamma
    * (raise each channel to the power of 1/2.2). If the color is already
    * non-linear, returns `this` unchanged rather than a new instance.
    *
    * @returns {ColorSRGB} A gamma-encoded copy of this color, or `this`
    *   if it's already non-linear.
    */
    toNonLinear() {
        if (!linear) return this;
        return new ColorSRGB(
            Math.pow(this.r, 1 / 2.2),
            Math.pow(this.g, 1 / 2.2),
            Math.pow(this.b, 1 / 2.2),
            this.a, false, this.deep
        );
    }

    getKeyDeclaration(inline) {
        if (inline) {
            if (linear) {
                if (deep) return "(;=";
                return "(=";
            }
            if (deep) return "(;";
            return "(#";
        }
        if (linear) {
            if (deep) return "(;=\n";
            return "(=\n";
        }
        if (deep) return "(;\n";
        return "(#\n";
    }
}


const colorProfChars = [
    null, null, null, null, null, null, null, null,
    2, null, 3, null, 3, null, null, null, 4
]

const colorProfRegTerminator = [
    "'", null, null, null, null, null, null, null,
    ".", null, ",", null, ":", null, null, null, ";"
]

const colorProfLinTerminator = [
    "^", null, null, null, null, null, null, null,
    "-", null, "<", null, ">", null, null, null, "="
]

const colorProfsPrimary = {
    "*": "Wildcard",
    "+": "ProPhoto",
    ",": undefined,
    "-": undefined,
    ".": undefined,
    "/": "Display P3",
    "0": "ACES2065-1",
    "1": "ACEScg",
    "2": "ACEScc",
    "3": "ACEScct",
    "4": "Rec. 2020",
    "5": "Adobe RGB",
    "6": "DCI-P3",
    "7": "Rec. 709",
}

const colorProfsSecondary = {
    ad: "Adobe Wide-Gamut RGB",
    ap: "Apple RGB",
    aw: "ARRI Wide Gamut",
    a4: "ARRI Wide Gamut 4",
    bs: "Best RGB",
    bt: "Beta RGB",
    bw: "Blackmagic Wide Gamut",
    cg: "Canon Cinema Gamut",
    cl: "CIE Lab",
    cx: "CIE XYZ",
    dw: "DaVinci Wide Gamut",
    dd: "DJI D-Gamut",
    d4: "Don RGB 4",
    es: "Ekta Space",
    ff: "Fujifilm F-Gamut",
    gp: "GoPro Protune Native",
    ll: "Leica L-Log",
    nn: "Nikon N-Log",
    nt: "NTSC",
    p1: "Panasonic V-Gamut",
    p2: "Panasonic V-Gamut2",
    p3: "Panasonic V-Gamut3",
    ps: "PAL/SECAM",
    r6: "Rec. 601",
    rh: "Rec. 2100 (HLG)",
    r2: "Rec. 2100 (PQ)",
    rc: "REDcolor",
    rw: "REDWideGamut",
    sc: "scRGB",
    sm: "SMPTE-C",
    "#": "sRGB",
    ss: "Sony S-Gamut3",
    sg: "Sony S-Gamut3.Cine",
    vs: "Sony Venice S-Gamut3",
    vg: "Sony Venice S-Gamut3.Cine"
};

const colorProfsPrimaryShort = {
    "*": "Wildcard",
    "+": "ProPhoto",
    ",": undefined,
    "-": undefined,
    ".": undefined,
    "/": "Dis.P3",
    "0": "ACES-1",
    "1": "ACEScg",
    "2": "ACEScc",
    "3": "ACEScct",
    "4": "Rec2020",
    "5": "AdobeRGB",
    "6": "DCI-P3",
    "7": "Rec709",
}

const colorProfsSecondaryShort = {
    ad: "Adobe W-G",
    ap: "Apple RGB",
    aw: "ARRI W-G",
    a4: "ARRI W-G4",
    bs: "Best RGB",
    bt: "Beta RGB",
    bw: "B.M. W-G",
    cg: "Canon C-G",
    cl: "CIE Lab",
    cx: "CIE XYZ",
    dw: "DaVinci W-G",
    dd: "DJI D-G",
    d4: "Don RGB4",
    es: "Ekta Space",
    ff: "Fuji F-G",
    gp: "GoPro P.N.",
    ll: "Leica L-L.",
    nn: "Nikon N-L.",
    nt: "NTSC",
    p1: "Pan. V-G",
    p2: "Pan. V-G2",
    p3: "Pan. V-G3",
    ps: "PAL/SECAM",
    r6: "Rec601",
    rh: "Rec2100",
    r2: "Rec2100",
    rc: "REDcolor",
    rw: "REDW-G",
    sc: "scRGB",
    sm: "SMPTE-C",
    "#": "sRGB",
    ss: "Sony S-G3",
    sg: "Sony S-G3.C",
    vs: "SonyV. S-G3",
    vg: "SonyV. S-G3.C"
};

const colorProfsPrecisionMax = [
    1, null, null, null, null, null, null, null,
    255, null, 1023, null, 4095, null, null, null, 65535
]

class ColorProfiled {
    constructor(r = 0, g = 0, b = 0, a = 1, space = "?", precision = 8, linear = false) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
        this.space = space;
        this.precision = precision;
        this.linear = linear;
    }

    toHex() {
        const chars = colorProfChars[this.precision];
        if (this.precision === 0) {
            const r = this.r == 0 ? "_" : cleanNumber(this.r);
            const g = this.g == 0 ? "_" : cleanNumber(this.g);
            const b = this.b == 0 ? "_" : cleanNumber(this.b);
            const a = Math.round(this.a * 255).toString(16).padStart(chars, "0");
            return this.a === 1 ? r + " " + g + " " + b : r + " " + g + " " + b + " " + a;
        }
        const r = this.r == 0 ? "_" : Math.round(this.r * colorProfsPrecisionMax[this.precision]).toString(16).padStart(chars, "0");
        const g = this.g == 0 ? "_" : Math.round(this.g * colorProfsPrecisionMax[this.precision]).toString(16).padStart(chars, "0");
        const b = this.b == 0 ? "_" : Math.round(this.b * colorProfsPrecisionMax[this.precision]).toString(16).padStart(chars, "0");
        const a = Math.round(this.a * colorProfsPrecisionMax[this.precision]).toString(16).padStart(chars, "0");
        if (this.precision > 8) return this.a === 1 ? r + " " + g + " " + b : r + " " + g + " " + b + " " + a;
        return this.a === 1 ? r + g + b : r + g + b + a;
    }

    toString() {
        if (this.linear) {
            if (this.deep) return ";=" + this.toHex();
            return "=" + this.toHex();
        }
        if (this.deep) return ";" + this.toHex();
        return "#" + this.toHex();
    }

    getShortSpaceName() {
        if (this.space.length == 1) {
            if (this.space >= "*" && this.space <= "9") return colorProfsPrimaryShort[this.space];
        }
        return colorProfsSecondaryShort[this.space];
    }

    getSpaceName() {
        if (this.space.length == 1) {
            if (this.space >= "*" && this.space <= "9") return colorProfsPrimary[this.space];
        }
        return colorProfsSecondary[this.space];
    }

    [inspect.custom](depth, options) {
        const prefix = options.stylize(this.precision, 'undefined');
        const label = options.stylize('PROF', 'special');
        const hex = options.stylize(this.toHex(), 'string');
        const space = this.getShortSpaceName();
        if (space === undefined) {
            const name = options.stylize(this.space, 'undefined');
            return `${prefix}${label}(${hex} ${name})`;
        }
        const name = options.stylize(space, 'undefined');
        return `${prefix}${label}(${hex} ${name})`;
    }

    getTypeTerminator() {
        if (linear) return colorProfLinTerminator[this.precision];
        return colorProfRegTerminator[this.precision];
    }

    getTypeDeclaration() {
        return `/${this.space}${this.getTypeTerminator()}`;
    }

    getKeyDeclaration(inline) {
        if (inline) return `(${this.getTypeDeclaration()}`;
        return `(${this.getTypeDeclaration()}\n`;
    }
}