import * as vscode from 'vscode';
import { InspectionViolation } from './inspector';

export class BxcmViewProvider implements vscode.TreeDataProvider<BxcmViewItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<BxcmViewItem | undefined | null | void> = new vscode.EventEmitter<BxcmViewItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<BxcmViewItem | undefined | null | void> = this._onDidChangeTreeData.event;

    private inspectionResults: Map<string, InspectionViolation[]> = new Map();
    private showingResults: boolean = false;

    constructor() { }

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    updateResults(results: Map<string, InspectionViolation[]>): void {
        this.inspectionResults = results;
        this.showingResults = true;
        this.refresh();
    }

    showActions(): void {
        this.showingResults = false;
        this.refresh();
    }

    getTreeItem(element: BxcmViewItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: BxcmViewItem): Thenable<BxcmViewItem[]> {
        if (!element) {
            // Root level
            if (this.showingResults) {
                return this.getInspectionResults();
            } else {
                return this.getActionButtons();
            }
        } else {
            // Child level - show violations for a file
            const items: BxcmViewItem[] = [];

            if (element.violations) {
                for (const violation of element.violations) {
                    const item = new BxcmViewItem(
                        `Line ${violation.line + 1}: ${violation.message}`,
                        '',
                        vscode.TreeItemCollapsibleState.None,
                        'violation'
                    );
                    item.filePath = element.filePath;
                    item.line = violation.line;
                    item.column = violation.column;
                    item.iconPath = new vscode.ThemeIcon('warning');

                    // Make it clickable to navigate to the violation
                    item.command = {
                        command: 'bxcm.navigateToViolation',
                        title: 'Navigate to Violation',
                        arguments: [element.filePath, violation.line, violation.column]
                    };

                    items.push(item);
                }
            }

            return Promise.resolve(items);
        }
    }

    private getActionButtons(): Thenable<BxcmViewItem[]> {
        const items: BxcmViewItem[] = [];

        const inspectionButton = new BxcmViewItem(
            'Code Inspection',
            'Run code inspection on Java files',
            vscode.TreeItemCollapsibleState.None,
            'action'
        );
        inspectionButton.iconPath = new vscode.ThemeIcon('search');
        inspectionButton.command = {
            command: 'bxcm.runInspection',
            title: 'Run Code Inspection'
        };
        items.push(inspectionButton);

        const wizardButton = new BxcmViewItem(
            'Service Wizard',
            'Generate Java service class with DTOs',
            vscode.TreeItemCollapsibleState.None,
            'action'
        );
        wizardButton.iconPath = new vscode.ThemeIcon('wand');
        wizardButton.command = {
            command: 'bxcm.serviceWizard',
            title: 'Open Service Wizard'
        };
        items.push(wizardButton);

        const dbioButton = new BxcmViewItem(
            'New DBIO',
            'Create new DBIO definition file',
            vscode.TreeItemCollapsibleState.None,
            'action'
        );
        dbioButton.iconPath = new vscode.ThemeIcon('database');
        dbioButton.command = {
            command: 'bxcm.newDbio',
            title: 'Create New DBIO'
        };
        items.push(dbioButton);

        return Promise.resolve(items);
    }

    private getInspectionResults(): Thenable<BxcmViewItem[]> {
        const items: BxcmViewItem[] = [];

        // Back button
        const backButton = new BxcmViewItem(
            '← Back to Actions',
            '',
            vscode.TreeItemCollapsibleState.None,
            'back'
        );
        backButton.iconPath = new vscode.ThemeIcon('arrow-left');
        backButton.command = {
            command: 'bxcm.showActions',
            title: 'Back to Actions'
        };
        items.push(backButton);

        // Results
        if (this.inspectionResults.size === 0) {
            const noIssuesItem = new BxcmViewItem(
                '✓ No violations found',
                '',
                vscode.TreeItemCollapsibleState.None,
                'info'
            );
            noIssuesItem.iconPath = new vscode.ThemeIcon('pass');
            items.push(noIssuesItem);
        } else {
            for (const [filePath, violations] of this.inspectionResults) {
                const fileName = filePath.split(/[\\/]/).pop() || filePath;
                const item = new BxcmViewItem(
                    `${fileName} (${violations.length} issue${violations.length > 1 ? 's' : ''})`,
                    filePath,
                    vscode.TreeItemCollapsibleState.Collapsed,
                    'file'
                );
                item.filePath = filePath;
                item.violations = violations;
                item.iconPath = new vscode.ThemeIcon('error');
                items.push(item);
            }
        }

        return Promise.resolve(items);
    }
}

class BxcmViewItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly description: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly itemType: 'action' | 'file' | 'violation' | 'back' | 'info'
    ) {
        super(label, collapsibleState);
        this.tooltip = description || label;
        this.description = description;
    }

    violations?: InspectionViolation[];
    filePath?: string;
    line?: number;
    column?: number;
}
