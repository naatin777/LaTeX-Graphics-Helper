export type FileType = {
    mime: string;
    ext: string;
};

export type FileData = {
    type: FileType;
    buffer: Buffer;
};

export type LogLevel = 'info' | 'warn' | 'error';

export type BitmapType = 'png' | 'jpeg';
