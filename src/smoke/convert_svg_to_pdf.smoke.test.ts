import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import { stub } from 'sinon';
import * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { convertSvgToPdf } from '../core/convert_svg_to_pdf';
import * as execFileUtils from '../utils/exec_file_in_workspace';

describe('convertSvgToPdf 実Chromeスモーク', () => {
    it('設定既定のChromeで実SVGをPDF化し、cropPdfの外部コマンド呼び出しまで到達する', async () => {
        const dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-svg-smoke-'));
        const inputPath = path.join(dir, 'diagram.svg');
        const svgText =
            '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><text x="10" y="40">smoke</text></svg>';
        await writeFile(inputPath, svgText);
        const workspaceFolder = { uri: vscode.Uri.file(dir), name: 'workspace', index: 0 };
        const appConfig = {
            execPathPdfcrop: 'pdfcrop',
            execPathPuppeteer: '',
            puppeteerBrowser: 'chrome',
            puppeteerChannel: 'chrome',
        } as AppConfig;
        const execStub = stub(execFileUtils, 'execFileInWorkspace').resolves('');
        try {
            const outputPath = await convertSvgToPdf(
                appConfig,
                inputPath,
                '${fileDirname}/converted/${fileBasenameNoExtension}.pdf',
                workspaceFolder,
            );
            const expected = path.join(dir, 'converted', 'diagram.pdf');
            const pdf = await readFile(expected);
            expect(outputPath).to.equal(expected);
            expect(pdf.toString('latin1', 0, 4)).to.equal('%PDF');
            expect(
                execStub.calledOnceWithExactly('pdfcrop', [expected, expected], workspaceFolder),
            ).to.equal(true);
        } finally {
            execStub.restore();
            await rm(dir, { recursive: true, force: true });
        }
    });
});
