import * as os from 'node:os';

import type { ChromeReleaseChannel, SupportedBrowser } from 'puppeteer-core' with {
    'resolution-mode': 'import',
};
import * as vscode from 'vscode';

export interface AppConfig {
    deleteUseTrash: boolean;
    execPathPdfcrop: string;
    execPathDrawio: string;
    execPathPdftocairo: string;
    execPathPuppeteer: string;
    puppeteerBrowser: SupportedBrowser;
    puppeteerChannel: ChromeReleaseChannel;
    outputPathCropPdf: string;
    outputPathSplitPdf: string;
    outputPathConvertDrawioToPdf: string;
    outputPathConvertDrawioToPdfDirectly: string;
    outputPathConvertPdfToPng: string;
    outputPathConvertPdfToJpeg: string;
    outputPathConvertPdfToSvg: string;
    outputPathConvertPngToPdf: string;
    outputPathConvertJpegToPdf: string;
    outputPathConvertSvgToPdf: string;
    outputPathClipboardImage: string;
    figurePlacementOptions: string[];
    figureAlignmentOptions: string[];
    figureGraphicsOptions: string[];
    subfigureVerticalAlignmentOptions: string[];
    subfigureWidthOptions: string[];
    subfigureSpacingOptions: string[];
}

export function getAppConfig(): AppConfig {
    return {
        deleteUseTrash: getDeleteUseTrash(),
        execPathPdfcrop: getExecPathPdfcrop(),
        execPathDrawio: getExecPathDrawio(),
        execPathPdftocairo: getExecPathPdftocairo(),
        execPathPuppeteer: getExecPathPuppeteer(),
        puppeteerBrowser: getPuppeteerBrowser(),
        puppeteerChannel: getPuppeteerChannel(),
        outputPathCropPdf: getOutputPathCropPdf(),
        outputPathSplitPdf: getOutputPathSplitPdf(),
        outputPathConvertDrawioToPdf: getOutputPathConvertDrawioToPdf(),
        outputPathConvertDrawioToPdfDirectly: getOutputPathConvertDrawioToPdfDirectly(),
        outputPathConvertPdfToPng: getOutputPathConvertPdfToPng(),
        outputPathConvertPdfToJpeg: getOutputPathConvertPdfToJpeg(),
        outputPathConvertPdfToSvg: getOutputPathConvertPdfToSvg(),
        outputPathConvertPngToPdf: getOutputPathConvertPngToPdf(),
        outputPathConvertJpegToPdf: getOutputPathConvertJpegToPdf(),
        outputPathConvertSvgToPdf: getOutputPathConvertSvgToPdf(),
        outputPathClipboardImage: getOutputPathClipboardImage(),
        figurePlacementOptions: getFigurePlacementOptions(),
        figureAlignmentOptions: getFigureAlignmentOptions(),
        figureGraphicsOptions: getFigureGraphicsOptions(),
        subfigureVerticalAlignmentOptions: getSubfigureVerticalAlignmentOptions(),
        subfigureWidthOptions: getSubfigureWidthOptions(),
        subfigureSpacingOptions: getSubfigureSpacingOptions(),
    };
}

function getDeleteUseTrash(): boolean {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<boolean>('delete.useTrash', true);
}

function getExecPathDrawio(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    const drawioCommand = configuration.get<string>('execPath.drawio');
    const platform = os.platform();

    if (platform === 'win32') {
        return drawioCommand || 'draw.io.exe';
    } else if (platform === 'darwin') {
        return drawioCommand || 'draw.io';
    } else {
        return drawioCommand || 'drawio';
    }
}

function getExecPathPdfcrop(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>('execPath.pdfcrop', 'pdfcrop');
}

function getExecPathPdftocairo(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>('execPath.pdftocairo', 'pdftocairo');
}

function getExecPathPuppeteer(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>('execPath.puppeteer', '');
}

function getPuppeteerBrowser(): SupportedBrowser {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<SupportedBrowser>('puppeteer.browser', 'chrome');
}

function getPuppeteerChannel(): ChromeReleaseChannel {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<ChromeReleaseChannel>('puppeteer.channel', 'chrome');
}

function getOutputPathCropPdf(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.cropPdf',
        '${fileDirname}/${fileBasenameNoExtension}-crop.pdf',
    );
}

function getOutputPathSplitPdf(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.splitPdf',
        '${fileDirname}/${fileBasenameNoExtension}-${page}.pdf',
    );
}

function getOutputPathConvertDrawioToPdf(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertDrawioToPdf',
        '${fileDirname}/${fileBasenameNoExtension}/${page}.pdf',
    );
}

function getOutputPathConvertDrawioToPdfDirectly(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertDrawioToPdfDirectly',
        '${fileDirname}/${fileBasenameNoExtension}.pdf',
    );
}

function getOutputPathConvertPdfToPng(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertPdfToPng',
        '${fileDirname}/${fileBasenameNoExtension}-${page}.png',
    );
}

function getOutputPathConvertPdfToJpeg(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertPdfToJpeg',
        '${fileDirname}/${fileBasenameNoExtension}-${page}.jpeg',
    );
}

function getOutputPathConvertPdfToSvg(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertPdfToSvg',
        '${fileDirname}/${fileBasenameNoExtension}-${page}.svg',
    );
}

function getOutputPathConvertPngToPdf(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertPngToPdf',
        '${fileDirname}/${fileBasenameNoExtension}.pdf',
    );
}

function getOutputPathConvertJpegToPdf(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertJpegToPdf',
        '${fileDirname}/${fileBasenameNoExtension}.pdf',
    );
}

function getOutputPathConvertSvgToPdf(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>(
        'outputPath.convertSvgToPdf',
        '${fileDirname}/${fileBasenameNoExtension}.pdf',
    );
}

function getOutputPathClipboardImage(): string {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string>('outputPath.clipboardImage', '${fileDirname}/${dateNow}');
}

function getFigurePlacementOptions(): string[] {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string[]>('figure.placementOptions', []);
}

function getFigureAlignmentOptions(): string[] {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string[]>('figure.alignmentOptions', []);
}

function getFigureGraphicsOptions(): string[] {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string[]>('figure.graphicsOptions', []);
}

function getSubfigureVerticalAlignmentOptions(): string[] {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string[]>('subfigure.verticalAlignmentOptions', []);
}

function getSubfigureWidthOptions(): string[] {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string[]>('subfigure.widthOptions', []);
}

function getSubfigureSpacingOptions(): string[] {
    const configuration = vscode.workspace.getConfiguration('latex-graphics-helper');
    return configuration.get<string[]>('subfigure.spacingOptions', []);
}
