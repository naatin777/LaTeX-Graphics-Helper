import * as path from 'node:path';

import { expect } from 'chai';
import * as fc from 'fast-check';
import type { SinonFakeTimers } from 'sinon';
import { useFakeTimers } from 'sinon';

import { generatePathFromTemplate } from '../../utils/generate_path_from_template.js';
import vscode from '../vscode_api.js';

describe('generatePathFromTemplate', () => {
    const sourcePath = '/path/to/my/file.pdf';
    const workspaceFolder: vscode.WorkspaceFolder = {
        uri: vscode.Uri.file('/path/to'),
        name: 'my-workspace',
        index: 0,
    };

    let clock: SinonFakeTimers;

    beforeEach(() => {
        clock = useFakeTimers({ now: 1755592839354, toFake: ['Date'] });
    });

    afterEach(() => {
        clock.restore();
    });

    context('ワークスペース内のファイルに対する置換', () => {
        const cases: {
            description: string;
            template: string;
            page?: string;
            expected: string;
        }[] = [
            {
                description: '${workspaceFolder}',
                template: '${workspaceFolder}/output.pdf',
                expected: path.join(workspaceFolder.uri.fsPath, 'output.pdf'),
            },
            {
                description: '${workspaceFolderBasename}',
                template: '${workspaceFolderBasename}/output.pdf',
                expected: path.join(workspaceFolder.name, 'output.pdf'),
            },
            {
                description: '${file}',
                template: '${file}.bak',
                expected: `${sourcePath}.bak`,
            },
            {
                description: '${relativeFile}',
                template: 'bak/${relativeFile}',
                expected: path.join('bak', path.relative(workspaceFolder.uri.fsPath, sourcePath)),
            },
            {
                description: '${relativeFileDirname}',
                template: '${relativeFileDirname}/output.pdf',
                expected: path.join(
                    path.dirname(path.relative(workspaceFolder.uri.fsPath, sourcePath)),
                    'output.pdf',
                ),
            },
            {
                description: '${fileBasename}',
                template: 'pre_${fileBasename}',
                expected: `pre_${path.basename(sourcePath)}`,
            },
            {
                description: '${fileBasenameNoExtension}',
                template: '${fileBasenameNoExtension}.txt',
                expected: `${path.basename(sourcePath, path.extname(sourcePath))}.txt`,
            },
            {
                description: '${fileDirname}',
                template: '${fileDirname}/newfile.txt',
                expected: path.join(path.dirname(sourcePath), 'newfile.txt'),
            },
            {
                description: '${fileExtname}',
                template: 'file${fileExtname}',
                expected: `file${path.extname(sourcePath)}`,
            },
            {
                description: '${page}',
                template: 'page-${page}.pdf',
                page: '3',
                expected: 'page-3.pdf',
            },
            {
                description: '${dateNow}',
                template: 'backup-${dateNow}',
                expected: 'backup-1755592839354',
            },
            {
                description: '複数のプレースホルダー',
                template: '${fileDirname}/${fileBasenameNoExtension}-${page}.png',
                page: '1',
                expected: path.join(
                    path.dirname(sourcePath),
                    `${path.basename(sourcePath, path.extname(sourcePath))}-1.png`,
                ),
            },
        ];

        for (const { description, template, page, expected } of cases) {
            it(`${description} を期待するパスへ置換する`, () => {
                const result = generatePathFromTemplate(
                    template,
                    sourcePath,
                    workspaceFolder,
                    page,
                );

                expect(result).to.equal(expected);
            });
        }
    });

    context('別ワークスペースに対する置換', () => {
        const inputPath = '/path/to/my/file.pdf';
        const anotherWorkspaceFolder: vscode.WorkspaceFolder = {
            uri: vscode.Uri.file('/workspace'),
            name: 'my-workspace',
            index: 0,
        };
        const page = 'tab';

        const cases: { template: string; expected: string }[] = [
            {
                template: '${workspaceFolder}/output.pdf',
                expected: path.join('/workspace', 'output.pdf'),
            },
            {
                template: '${workspaceFolderBasename}/output.pdf',
                expected: path.join('my-workspace', 'output.pdf'),
            },
            { template: '${file}.pdf', expected: '/path/to/my/file.pdf.pdf' },
            { template: '${relativeFile}.pdf', expected: '../path/to/my/file.pdf.pdf' },
            {
                template: '${relativeFileDirname}/output.pdf',
                expected: path.join('../path/to/my', 'output.pdf'),
            },
            { template: 'abc/${fileBasename}', expected: 'abc/file.pdf' },
            { template: '${fileBasenameNoExtension}.png', expected: 'file.png' },
            {
                template: '${fileDirname}/output.pdf',
                expected: path.join('/path/to/my', 'output.pdf'),
            },
            { template: 'output${fileExtname}', expected: 'output.pdf' },
            { template: 'output-${page}.pdf', expected: 'output-tab.pdf' },
            { template: 'output-${dateNow}.pdf', expected: `output-${1755592839354}.pdf` },
            {
                template: '${fileDirname}/${fileBasenameNoExtension}-crop.pdf',
                expected: path.join('/path/to/my', 'file-crop.pdf'),
            },
            { template: inputPath, expected: inputPath },
        ];

        for (const { template, expected } of cases) {
            it(`テンプレート ${template} を期待するパスへ置換する`, () => {
                const result = generatePathFromTemplate(
                    template,
                    inputPath,
                    anotherWorkspaceFolder,
                    page,
                );

                expect(result).to.equal(expected);
            });
        }
    });

    context('特殊パターンやプレースホルダー文字を含む値が渡されたとき', () => {
        it('パスやページ名に含まれる $& や $$ を置換パターンとして解釈しない', () => {
            const specialSource = '/path/to/my/fig_$$_$&.pdf';

            const result = generatePathFromTemplate(
                '${fileDirname}/${fileBasenameNoExtension}-${page}.pdf',
                specialSource,
                workspaceFolder,
                'tab_$&_$$',
            );

            expect(result).to.equal(path.join('/path/to/my', 'fig_$$_$&-tab_$&_$$.pdf'));
        });

        it('パス自体に含まれる ${page} などを連鎖置換しない', () => {
            const sourceWithPlaceholder = '/path/to/my/${page}.pdf';

            const result = generatePathFromTemplate(
                '${fileDirname}/${fileBasenameNoExtension}-${page}.pdf',
                sourceWithPlaceholder,
                workspaceFolder,
                'actual-page',
            );

            expect(result).to.equal(path.join('/path/to/my', '${page}-actual-page.pdf'));
        });

        it('任意のソースパスとページ名で $ パターン解釈や連鎖置換が起きない', () => {
            const trickyStrings = fc.oneof(
                fc.string(),
                fc.constantFrom('$&', '$$', '$1', '${page}', '${file}', '${workspaceFolder}'),
            );

            fc.assert(
                fc.property(trickyStrings, trickyStrings, (arbitrarySource, arbitraryPage) => {
                    const result = generatePathFromTemplate(
                        '${file}|${page}',
                        arbitrarySource,
                        workspaceFolder,
                        arbitraryPage,
                    );
                    expect(result).to.equal(`${arbitrarySource}|${arbitraryPage}`);
                }),
            );
        });
    });
});
