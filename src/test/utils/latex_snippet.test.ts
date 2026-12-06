import { expect } from 'chai';

import type { AppConfig } from '../../configuration';
import { LatexSnippet } from '../../utils/latex_snippet';

describe('LatexSnippet', () => {
    let appConfig: AppConfig;

    beforeEach(() => {
        appConfig = {
            figurePlacementOptions: ['h', 't', 'b', 'p', '!'],
            figureAlignmentOptions: ['\\centering'],
            figureGraphicsOptions: ['[width=\\linewidth]', '[width=0.8\\linewidth]'],
            subfigureVerticalAlignmentOptions: ['t', 'c', 'b'],
            subfigureWidthOptions: ['0.45\\linewidth', '0.9\\linewidth'],
            subfigureSpacingOptions: ['\\hfill', '\\quad'],
        } as AppConfig;
    });

    context('基本操作', () => {
        it('テキストを追加できる', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.appendText('hello');

            expect(snippet.snippet.value).to.equal('hello');
        });

        it('番号付きプレースホルダーを追加できる', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.appendPlaceholder('caption');

            expect(snippet.snippet.value).to.equal('${1:caption}');
        });

        it('オプションと引数を含む includegraphics コマンドを生成できる', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.appendCommand(
                'includegraphics',
                () => snippet.appendGraphicsOptions(),
                () => snippet.appendText('path/to/image'),
            );

            expect(snippet.snippet.value).to.equal(
                '\\\\includegraphics${1|[width=\\\\linewidth],[width=0.8\\\\linewidth]|}{path/to/image\\}',
            );
        });

        it('figure 環境で内容を囲み改行とインデントを付与する', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.wrapEnvironment('figure', () => {
                snippet.lineBreak();
                snippet.appendText('content').lineEnd();
            });

            expect(snippet.snippet.value).to.equal(
                '\\\\begin{figure\\}\n\tcontent\n\\\\end{figure\\}',
            );
        });

        it('環境をネストしたときに深さに応じたインデントを付与する', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.wrapEnvironment('figure', () => {
                snippet.lineBreak();
                snippet.wrapEnvironment('center', () => {
                    snippet.lineBreak();
                    snippet.appendText('content');
                });
                snippet.lineEnd();
            });

            expect(snippet.snippet.value).to.equal(
                '\\\\begin{figure\\}\n\t\t\\\\begin{center\\}\n\t\tcontent\t\\\\end{center\\}\n\\\\end{figure\\}',
            );
        });

        it('さまざまな形式のパスをスラッシュ区切りの LaTeX パスへ変換する', () => {
            const snippet = new LatexSnippet(appConfig);

            const paths = {
                windows: snippet.convertToLatexPath('C:\\Users\\test\\file.txt'),
                posix: snippet.convertToLatexPath('C:/Users/test/file.txt'),
                absolute: snippet.convertToLatexPath('/home/test/file.txt'),
                relative: snippet.convertToLatexPath('home/test/file.txt'),
                normalized: snippet.convertToLatexPath('../home/test/../file.txt'),
            };

            expect(paths.windows).to.equal('C:/Users/test/file.txt');
            expect(paths.posix).to.equal('C:/Users/test/file.txt');
            expect(paths.absolute).to.equal('/home/test/file.txt');
            expect(paths.relative).to.equal('home/test/file.txt');
            expect(paths.normalized).to.equal('../home/file.txt');
        });
    });

    context('設定オプションに応じた出力', () => {
        it('配置オプションが複数あるときは選択肢プレースホルダーを生成する', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.appendFigurePlacement();

            expect(snippet.snippet.value).to.equal('${1|h,t,b,p,!|}');
        });

        it('配置オプションが1つだけのときはプレースホルダーなしで追加する', () => {
            appConfig.figurePlacementOptions = ['[H]'];
            const snippet = new LatexSnippet(appConfig);

            snippet.appendFigurePlacement();

            expect(snippet.snippet.value).to.equal('[H]');
        });

        it('揃え位置が1つだけのときはそのまま追加する', () => {
            appConfig.figureAlignmentOptions = ['centering'];
            const snippet = new LatexSnippet(appConfig);

            snippet.appendFigureAlignment();

            expect(snippet.snippet.value).to.equal('centering');
        });

        it('graphics オプションが複数あるときは選択肢プレースホルダーを生成する', () => {
            const snippet = new LatexSnippet(appConfig);

            snippet.appendGraphicsOptions();

            expect(snippet.snippet.value).to.equal(
                '${1|[width=\\\\linewidth],[width=0.8\\\\linewidth]|}',
            );
        });
    });
});
