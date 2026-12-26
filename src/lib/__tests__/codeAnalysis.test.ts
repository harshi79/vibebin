import { describe, expect, it } from 'vitest';
import {
  buildCodeMap,
  extractOutline,
  guessLanguage,
  identifierSet,
  isCommentLine,
  LINE_BLANK,
  LINE_COMMENT,
  LINE_DECL,
  lineHash,
  parseLineHash,
  sharedTerms,
} from '@/lib/codeAnalysis';

describe('extractOutline', () => {
  it('finds TypeScript declarations with line numbers', () => {
    const src = [
      "import x from 'y';",
      'export function loadUser(id: string) {',
      '  return id;',
      '}',
      'export const fetchPosts = async (page: number) => {',
      '};',
      'class Store {}',
      'interface Props { a: string }',
      'type Id = string;',
      'if (ready) {',
    ];
    const names = extractOutline(src, 'typescript').map((s) => [s.name, s.line]);
    expect(names).toEqual([
      ['loadUser', 2],
      ['fetchPosts', 5],
      ['Store', 7],
      ['Props', 8],
      ['Id', 9],
    ]);
  });

  it('handles python, go, rust and java', () => {
    expect(extractOutline(['class A:', '    def run(self):'], 'python').map((s) => s.name)).toEqual(['A', 'run']);
    expect(extractOutline(['func (s *Srv) Serve() error {', 'type Srv struct {'], 'go').map((s) => s.name)).toEqual(['Serve', 'Srv']);
    expect(extractOutline(['pub fn main() {', 'struct Point {'], 'rust').map((s) => s.name)).toEqual(['main', 'Point']);
    expect(extractOutline(['public static void main(String[] args) {'], 'java').map((s) => s.name)).toEqual(['main']);
  });

  it('uses headings for markdown and ignores comments', () => {
    expect(extractOutline(['# Title', 'text', '## Usage'], 'markdown')).toEqual([
      { name: 'Title', kind: 'h1', line: 1, depth: 0 },
      { name: 'Usage', kind: 'h2', line: 3, depth: 1 },
    ]);
    expect(extractOutline(['// function fake() {}'], 'javascript')).toEqual([]);
  });

  it('finds SQL tables', () => {
    expect(extractOutline(['CREATE TABLE IF NOT EXISTS users (', ');'], 'sql')[0].name).toBe('users');
  });
});

describe('buildCodeMap', () => {
  it('classifies lines and keeps previews for short pastes', () => {
    const map = buildCodeMap(['// hi', '', 'function a() {', '  go();'], 'javascript');
    expect(map.kinds).toEqual([LINE_COMMENT, LINE_BLANK, LINE_DECL, 1]);
    expect(map.indents[3]).toBe(2);
    expect(map.bucket).toBe(1);
    expect(map.previews?.[2]).toBe('function a() {');
  });

  it('buckets very long pastes and drops previews', () => {
    const lines = Array.from({ length: 10_000 }, (_, i) => `x${i}`);
    const map = buildCodeMap(lines, 'plaintext');
    expect(map.bucket).toBe(3);
    expect(map.heights.length).toBe(Math.ceil(10_000 / 3));
    expect(map.previews).toBeNull();
  });
});

describe('line hashes', () => {
  it('parses and clamps ranges', () => {
    expect(parseLineHash('#L5', 10)).toEqual({ start: 5, end: 5 });
    expect(parseLineHash('#L8-L3', 10)).toEqual({ start: 3, end: 8 });
    expect(parseLineHash('#L4-99', 10)).toEqual({ start: 4, end: 10 });
    expect(parseLineHash('#foo', 10)).toBeNull();
    expect(parseLineHash('#L1<script>', 10)).toBeNull();
    expect(lineHash(2, 2)).toBe('#L2');
    expect(lineHash(2, 6)).toBe('#L2-L6');
  });
});

describe('related matching', () => {
  it('ignores stop words and scores overlap', () => {
    const a = identifierSet('const fetchUser = async () => fetchUser(userId)');
    expect([...a]).toEqual(['fetchUser', 'userId']);
    const b = identifierSet('function fetchUser(userId, token) {}');
    const { score, shared } = sharedTerms(a, b);
    expect(shared.sort()).toEqual(['fetchUser', 'userId']);
    expect(score).toBeCloseTo(2 / 2, 5);
    expect(sharedTerms(a, new Set()).score).toBe(0);
  });

  it('detects comments per language', () => {
    expect(isCommentLine('  # note', 'python')).toBe(true);
    expect(isCommentLine('#include <x>', 'c')).toBe(false);
    expect(isCommentLine('# Heading', 'markdown')).toBe(false);
  });
});

describe('guessLanguage', () => {
  it('recognises common languages', () => {
    expect(guessLanguage('def main():\n    print("hi")\n\nif __name__ == "__main__":\n    main()')).toBe('python');
    expect(guessLanguage('package main\n\nimport "fmt"\n\nfunc main() {\n  x := 1\n  fmt.Println(x)\n}')).toBe('go');
    expect(guessLanguage('interface User { id: string }\nexport type Id = string;\nconst a: number = 1;')).toBe('typescript');
    expect(guessLanguage('SELECT id, name FROM users WHERE id = 1;\nUPDATE users SET name = 1;')).toBe('sql');
    expect(guessLanguage('{"a": 1, "b": [1, 2]}')).toBe('json');
    expect(guessLanguage('# Title\n\nSome text with a [link](https://x.y)\n\n## More')).toBe('markdown');
  });

  it('stays quiet on prose or tiny inputs', () => {
    expect(guessLanguage('hello')).toBeNull();
    expect(guessLanguage('Just a note about the weekend plans and groceries to buy.')).toBeNull();
  });
});

describe('extractOutline html', () => {
  it('lists headings and landmark elements', () => {
    const out = extractOutline(['<main>', '  <h1>Welcome</h1>', '  <section id="pricing">', '</main>'], 'html');
    expect(out.map((s) => [s.name, s.kind])).toEqual([
      ['main', 'main'],
      ['Welcome', 'h1'],
      ['pricing', 'section'],
    ]);
  });
});
