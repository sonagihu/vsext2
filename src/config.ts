import * as vscode from 'vscode';

export class ConfigManager {
    public static isInspectionEnabled(): boolean {
        const config = vscode.workspace.getConfiguration('bxcm.inspection');
        return config.get<boolean>('enabled', true);
    }

    public static shouldScanOnSave(): boolean {
        const config = vscode.workspace.getConfiguration('bxcm.inspection');
        return config.get<boolean>('scanOnSave', true);
    }

    public static shouldScanOnOpen(): boolean {
        const config = vscode.workspace.getConfiguration('bxcm.inspection');
        return config.get<boolean>('scanOnOpen', true);
    }

    public static getInspectionRules(): any {
        const config = vscode.workspace.getConfiguration('bxcm.inspection');
        return config.get('rules', { prohibitedStrings: ['sonagii'] });
    }
}
