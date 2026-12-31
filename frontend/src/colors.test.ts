import tailwindTheme from 'tailwindcss/theme.css?raw';
import { describe, expect, it } from 'vitest';
import tokens from './index.css?raw';

/** The app's code, as text: every source file but the tests and their helpers. */
const sources = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/gi;

function definedTokens(css: string) {
  return [...css.matchAll(/(--color-[\w-]+)\s*:/g)].map((match) => match[1]);
}

/** A Tailwind color class such as `hover:bg-sea-hover`, or the token's own `var()` name. */
function usesToken(text: string, token: string) {
  const name = token.slice('--color-'.length);
  const utility = '(?:bg|text|border(?:-[xytrblse])?|ring|outline|fill|stroke|decoration|accent|caret|divide|shadow)';
  return new RegExp(`(?<![\\w-])${utility}-${name}(?![\\w-])|${token}(?![\\w-])`).test(text);
}

function findInSources(pattern: RegExp) {
  return Object.entries(sources).flatMap(([file, text]) =>
    [...text.matchAll(pattern)].map((match) => ({ file, found: match[0] })),
  );
}

/** Colors are tokens in index.css, so light and dark mode each set them in one place (spec 3.1). */
describe('colors', () => {
  it('are only written in index.css', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(findInSources(COLOR)).toEqual([]);
  });

  it('come from tokens that exist, since a misspelled var() draws nothing', () => {
    const known = new Set([...definedTokens(tokens), ...definedTokens(tailwindTheme)]);
    const used = findInSources(/--color-[\w-]+/g);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((use) => !known.has(use.found))).toEqual([]);
  });

  it('are all used, so none is left behind when its last use moves to another token', () => {
    const tokensWithoutDefinitions = tokens.replace(/--color-[\w-]+\s*:/g, '');
    const code = [...Object.values(sources), tokensWithoutDefinitions].join('\n');
    const defined = [...new Set(definedTokens(tokens))];
    expect(defined.length).toBeGreaterThan(40);
    expect(defined.filter((token) => !usesToken(code, token))).toEqual([]);
  });
});
