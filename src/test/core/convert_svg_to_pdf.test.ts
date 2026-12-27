import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { expect } from 'chai';
import type { Browser, Page } from 'puppeteer-core' with { 'resolution-mode': 'import' };
import { restore, stub } from 'sinon';
import * as vscode from 'vscode';

import type { AppConfig } from '../../configuration';
import { convertSvgToPdf } from '../../core/convert_svg_to_pdf';
import * as execFileUtils from '../../utils/exec_file_in_workspace';
import * as puppeteerUtils from '../../utils/puppeteer';

const appConfig = {
    execPathPdfcrop: 'pdfcrop',
    execPathPuppeteer: '',
    puppeteerBrowser: 'chrome',
    puppeteerChannel: 'chrome',
} as AppConfig;

describe('convertSvgToPdf', () => {
    let dir: string;
    let inputPath: string;
    let workspaceFolder: vscode.WorkspaceFolder;
    const svgText = '<svg xmlns="http://www.w3.org/2000/svg"><text>hi</text></svg>';
    const outputTemplatePath = '${fileDirname}/converted/${fileBasenameNoExtension}.pdf';

    beforeEach(async () => {
        dir = await mkdtemp(path.join(os.tmpdir(), 'lgh-svg-'));
        inputPath = path.join(dir, 'diagram.svg');
        await writeFile(inputPath, svgText);
        workspaceFolder = { uri: vscode.Uri.file(dir), name: 'workspace', index: 0 };
    });

    afterEach(async () => {
        restore();
        await rm(dir, { recursive: true, force: true });
    });

    function expectedOutputPath(): string {
        return path.join(dir, 'converted', 'diagram.pdf');
    }

    function stubBrowser(pdfError?: unknown) {
        const events: string[] = [];
        const result = {
            events,
            launchOptions: undefined as unknown,
            setContentArgs: [] as unknown[],
            pdfArgs: [] as unknown[],
        };
        const fakePage = {
            setContent: async (...args: unknown[]) => {
                events.push('setContent');
                result.setContentArgs = args;
            },
            pdf: async (...args: unknown[]) => {
                events.push('pdf');
                result.pdfArgs = args;
                if (pdfError !== undefined) {
                    throw pdfError;
                }
                const options = args[0] as { path: string };
                await writeFile(options.path, '%PDF-1.4 fake');
            },
        } as unknown as Page;
        const fakeBrowser = {
            newPage: async () => {
                events.push('newPage');
                return fakePage;
            },
            close: async () => {
                events.push('close');
            },
        } as unknown as Browser;
        const launchStub = stub(puppeteerUtils, 'launchBrowser').callsFake(async (options) => {
            events.push('launch');
            result.launchOptions = options;
            return fakeBrowser;
        });
        const execStub = stub(execFileUtils, 'execFileInWorkspace').callsFake(async () => {
            events.push('crop');
            return '';
        });
        return Object.assign(result, { launchStub, execStub });
    }

    it('起動オプションと変換順序を守り、最後にブラウザを閉じる', async () => {
        const fakes = stubBrowser();

        const outputPath = await convertSvgToPdf(
            appConfig,
            inputPath,
            outputTemplatePath,
            workspaceFolder,
        );

        expect(outputPath).to.equal(expectedOutputPath());
        expect(fakes.launchOptions).to.deep.equal({
            browser: 'chrome',
            channel: 'chrome',
            executablePath: '',
        });
        expect(fakes.setContentArgs).to.deep.equal([svgText, { waitUntil: 'load' }]);
        expect(fakes.pdfArgs).to.deep.equal([{ path: expectedOutputPath() }]);
        expect(fakes.execStub.firstCall.args[1]).to.deep.equal([
            expectedOutputPath(),
            expectedOutputPath(),
        ]);
        expect(fakes.events).to.deep.equal([
            'launch',
            'newPage',
            'setContent',
            'pdf',
            'crop',
            'close',
        ]);
    });

    it('PDF生成が失敗してもブラウザを閉じてエラーを伝える', async () => {
        const fakes = stubBrowser(new Error('pdf failed'));

        let caught: unknown;
        try {
            await convertSvgToPdf(appConfig, inputPath, outputTemplatePath, workspaceFolder);
        } catch (error) {
            caught = error;
        }

        expect(caught).to.be.instanceOf(Error);
        expect((caught as Error).message).to.equal('pdf failed');
        expect(fakes.events).to.deep.equal(['launch', 'newPage', 'setContent', 'pdf', 'close']);
    });

    it('Errorでない失敗はErrorに正規化される', async () => {
        const fakes = stubBrowser('boom');

        let caught: unknown;
        try {
            await convertSvgToPdf(appConfig, inputPath, outputTemplatePath, workspaceFolder);
        } catch (error) {
            caught = error;
        }

        expect(caught).to.be.instanceOf(Error);
        expect((caught as Error).message).to.equal('boom');
        expect(fakes.events).to.deep.equal(['launch', 'newPage', 'setContent', 'pdf', 'close']);
    });

    it('起動に失敗した場合は閉じる対象が無く、エラーを伝える', async () => {
        const launchStub = stub(puppeteerUtils, 'launchBrowser').rejects(
            new Error('launch failed'),
        );

        let caught: unknown;
        try {
            await convertSvgToPdf(appConfig, inputPath, outputTemplatePath, workspaceFolder);
        } catch (error) {
            caught = error;
        }

        expect(launchStub.calledOnce).to.equal(true);
        expect((caught as Error).message).to.equal('launch failed');
    });

    it('puppeteer-coreを動的importでき、launchが関数として取得できる', async () => {
        const puppeteer = await import('puppeteer-core');

        expect(typeof puppeteer.launch).to.equal('function');
    });
});
