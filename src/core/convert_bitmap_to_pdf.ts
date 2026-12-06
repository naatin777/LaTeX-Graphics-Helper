import { PDFDocument } from 'pdf-lib';
import * as vscode from 'vscode';

import type { BitmapType } from '../type';
import { createFolder } from '../utils/create_folder';
import { generatePathFromTemplate } from '../utils/generate_path_from_template';

export async function convertBitmapToPdf(
    inputPath: string,
    outputTemplatePath: string,
    workspaceFolder: vscode.WorkspaceFolder,
    type: BitmapType,
): Promise<string> {
    const replacedOutputPath = generatePathFromTemplate(
        outputTemplatePath,
        inputPath,
        workspaceFolder,
    );
    const pdfDoc = await PDFDocument.create();
    const imageBytes = await vscode.workspace.fs.readFile(vscode.Uri.file(inputPath));
    const image =
        type === 'jpeg' ? await pdfDoc.embedJpg(imageBytes) : await pdfDoc.embedPng(imageBytes);
    const page = pdfDoc.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    const pdfBytes = await pdfDoc.save();
    await createFolder(replacedOutputPath);
    await vscode.workspace.fs.writeFile(vscode.Uri.file(replacedOutputPath), pdfBytes);
    return replacedOutputPath;
}
