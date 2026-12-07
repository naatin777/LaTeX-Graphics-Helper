import type * as vscode from 'vscode';

import type { AppConfig } from '../configuration';
import { getAppConfig } from '../configuration';
import { convertBitmapToPdf } from '../core/convert_bitmap_to_pdf';
import { convertSvgToPdf } from '../core/convert_svg_to_pdf';
import { localeMap } from '../locale_map';
import { runUriCommand } from './run_uri_command';

export function runConvertPngToPdfCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertPngToPdfProcess'),
        async (fileUri, workspaceFolder) => {
            await convertBitmapToPdf(
                fileUri.fsPath,
                appConfig.outputPathConvertPngToPdf,
                workspaceFolder,
                'png',
            );
        },
    );
}

export function runConvertJpegToPdfCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertJpegToPdfProcess'),
        async (fileUri, workspaceFolder) => {
            await convertBitmapToPdf(
                fileUri.fsPath,
                appConfig.outputPathConvertJpegToPdf,
                workspaceFolder,
                'jpeg',
            );
        },
    );
}

export function runConvertSvgToPdfCommand(
    uri?: vscode.Uri,
    uris?: vscode.Uri[],
    appConfig: AppConfig = getAppConfig(),
) {
    return runUriCommand(
        uri,
        uris,
        localeMap('convertSvgToPdfProcess'),
        async (fileUri, workspaceFolder) => {
            await convertSvgToPdf(
                appConfig,
                fileUri.fsPath,
                appConfig.outputPathConvertSvgToPdf,
                workspaceFolder,
            );
        },
    );
}
