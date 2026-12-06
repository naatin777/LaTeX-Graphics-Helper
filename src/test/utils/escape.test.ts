import { expect } from 'chai';

import { escapeLatex, escapeLatexLabel } from '../../utils/escape';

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
    });
});
