import * as vscode from 'vscode';

import localeJa from '../package.nls.ja.json';
import localeEn from '../package.nls.json';

export type LocaleKeyType = keyof typeof localeEn;

const localeTables: Record<string, Record<string, string>> = {
    ja: localeJa,
};

const localeTable: Record<string, string> = {
    ...localeEn,
    ...localeTables[vscode.env.language],
};

export const localeMap = (key: LocaleKeyType): string => localeTable[key] || key;
