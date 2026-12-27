import * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { createFolder } from '../utils/create_folder';
import { generatePathFromTemplate } from '../utils/generate_path_from_template';
import { launchBrowser } from '../utils/puppeteer';
import { cropPdf } from './crop_pdf';

export async function convertSvgToPdf(
    appConfig: AppConfig,
    inputPath: string,
    outputTemplatePath: string,
    workspaceFolder: vscode.WorkspaceFolder,
): Promise<string> {
    const outputPath = generatePathFromTemplate(outputTemplatePath, inputPath, workspaceFolder);
    const svgContent = await vscode.workspace.fs.readFile(vscode.Uri.file(inputPath));

    let browser;
    try {
        browser = await launchBrowser({
            browser: appConfig.puppeteerBrowser,
            channel: appConfig.puppeteerChannel,
            executablePath: appConfig.execPathPuppeteer,
        });
        const page = await browser.newPage();
        await page.setContent(svgContent.toString(), { waitUntil: 'load' });
        await createFolder(outputPath);
        await page.pdf({ path: outputPath });
        await cropPdf(appConfig, outputPath, outputPath, workspaceFolder);
    } catch (error) {
        throw error instanceof Error ? error : new Error(String(error));
    } finally {
        if (browser) {
            await browser.close();
        }
    }
    return outputPath;
}
