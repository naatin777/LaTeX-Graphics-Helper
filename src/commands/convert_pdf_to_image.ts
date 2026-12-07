import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { convertPdfToJpeg, convertPdfToPng, convertPdfToSvg } from '../core/convert_pdf_to_image';
import { localeMap } from '../locale_map';
import { runUriCommand } from './run_uri_command';

export function runConvertPdfToPngCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertPdfToPngProcess'),
        async (fileUri, workspaceFolder) => {
            await convertPdfToPng(
                appConfig,
                fileUri.fsPath,
                appConfig.outputPathConvertPdfToPng,
                workspaceFolder,
            );
        },
    );
}

export function runConvertPdfToJpegCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertPdfToJpegProcess'),
        async (fileUri, workspaceFolder) => {
            await convertPdfToJpeg(
                appConfig,
                fileUri.fsPath,
                appConfig.outputPathConvertPdfToJpeg,
                workspaceFolder,
            );
        },
    );
}

export function runConvertPdfToSvgCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertPdfToSvgProcess'),
        async (fileUri, workspaceFolder) => {
            await convertPdfToSvg(
                appConfig,
                fileUri.fsPath,
                appConfig.outputPathConvertPdfToSvg,
                workspaceFolder,
            );
        },
    );
}
