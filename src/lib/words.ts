// Small pieces of wording shared by the server and the browser, so a list or a count reads the same
// on every page.

/** "Ada", "Ada and Bo", "Ada, Bo and Cy". */
export function andList(parts: readonly string[]): string {
	return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "1 game", "3 games". */
export function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

/**
 * Whether what someone typed to confirm matches a name: spaces tidied, case ignored. The server checks
 * a transfer or a delete by it, and the browser enables the button by it, so the two always agree.
 */
export function typedNameMatches(typed: unknown, name: string): boolean {
	return typeof typed === 'string' && typed.replace(/\s+/g, ' ').trim().toLocaleLowerCase() === name.toLocaleLowerCase();
}
