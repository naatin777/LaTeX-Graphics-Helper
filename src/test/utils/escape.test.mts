import { expect } from 'chai';
import * as fc from 'fast-check';

import { escapeLatex, escapeLatexLabel } from '../../utils/escape.js';

describe('エスケープ処理', () => {
    context('escapeLatex', () => {
        const cases = [
            {
                description: '記号とテキストが混在する文字列',
                input: '123 abc &#$@|',
                expected: '123 abc \\&\\#\\$@\\textbar ',
            },
            {
                description: '山括弧が連続する文字列',
                input: '!<>><?',
                expected: '!\\textless \\textgreater \\textgreater \\textless ?',
            },
            {
                description: 'パーセントと波括弧が連続する文字列',
                input: '%%%}}{{',
                expected: '\\%\\%\\%\\}\\}\\{\\{',
            },
            {
                description: 'すべての特殊文字を含む文字列',
                input: 'a\\b%c{d}e&f#g$h^i~j_k|l<m>n',
                expected:
                    'a\\textbackslash b\\%c\\{d\\}e\\&f\\#g\\$h\\textasciicircum i\\textasciitilde j\\_k\\textbar l\\textless m\\textgreater n',
            },
        ];

        for (const { description, input, expected } of cases) {
            it(`${description}を LaTeX コマンドへ置換する`, () => {
                const escaped = escapeLatex(input);

                expect(escaped).to.equal(expected);
            });
        }

        it('任意の文字列に対してエスケープ後の結果に生の特殊文字が残らない', () => {
            const escapedTokens =
                /\\(?:textbackslash |textasciicircum |textasciitilde |textbar |textless |textgreater |[%{}&#$_])/g;

            fc.assert(
                fc.property(fc.string(), (input) => {
                    const escaped = escapeLatex(input);
                    const remainder = escaped.replace(escapedTokens, '');
                    expect(remainder).to.not.match(/[\\%{}&#$^~_|<>]/);
                }),
            );
        });

        it('任意の2文字列の連結に対して準同型である', () => {
            fc.assert(
                fc.property(fc.string(), fc.string(), (a, b) => {
                    expect(escapeLatex(a + b)).to.equal(escapeLatex(a) + escapeLatex(b));
                }),
            );
        });
    });

    context('escapeLatexLabel', () => {
        const cases = [
            { input: 'a\\b%c{d}e&f#g', expected: 'abcde&fg' },
            { input: '_}{{}_\\+##+\\-%%-', expected: '__++--' },
            { input: 'a&1b%[2c]&3', expected: 'a&1b[2c]&3' },
            { input: '\\\\\\{{{{{}}}}}##?><!', expected: '?><!' },
        ];

        for (const { input, expected } of cases) {
            it(`${JSON.stringify(input)} からラベルに使える文字だけを残す`, () => {
                const label = escapeLatexLabel(input);

                expect(label).to.equal(expected);
            });
        }

        it('任意の文字列に対して禁止文字を含まず、2回適用しても結果が変わらない', () => {
            fc.assert(
                fc.property(fc.string(), (input) => {
                    const once = escapeLatexLabel(input);
                    expect(once).to.not.match(/[\\%{}#]/);
                    expect(escapeLatexLabel(once)).to.equal(once);
                }),
            );
        });
    });
});
