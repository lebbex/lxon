/**
 * @file numerics.js
 * 
 * Copyright 2026 Lebbex. All rights reserved.
 * Licensed under the LXON Developer License (https://lxon.lebbex.com/license).
 * See the LICENSE file for the full notice.
 */


import { inspect } from "util"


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


export { Monetary };