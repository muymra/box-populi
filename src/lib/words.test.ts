import { describe, expect, it } from 'vitest';
import { andList, plural, typedNameMatches } from './words.ts';

describe('wording', () => {
	it('lists with "and" before the last', () => {
		expect(andList([])).toBe('');
		expect(andList(['Ada'])).toBe('Ada');
		expect(andList(['Ada', 'Bo'])).toBe('Ada and Bo');
		expect(andList(['Ada', 'Bo', 'Cy'])).toBe('Ada, Bo and Cy');
	});

	it('counts in the singular for one', () => {
		expect(plural(1, 'game', 'games')).toBe('1 game');
		expect(plural(0, 'game', 'games')).toBe('0 games');
	});

	it('matches a typed name with spaces tidied and case ignored, and nothing else', () => {
		expect(typedNameMatches('  thursday   club ', 'Thursday Club')).toBe(true);
		expect(typedNameMatches('Thursday', 'Thursday Club')).toBe(false);
		expect(typedNameMatches(null, 'Thursday Club')).toBe(false);
	});
});
