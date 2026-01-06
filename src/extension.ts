import * as vscode from 'vscode';
import { Inspector } from './inspector';
import { ConfigManager } from './config';
import { BxcmViewProvider } from './inspectionView';
import { ServiceWizard } from './serviceWizard';
import { DbioEditorProvider } from './dbioEditor';
import * as path from 'path';
import * as fs from 'fs';

let inspector: Inspector;
let diagnosticCollection: vscode.DiagnosticCollection;
let bxcmViewProvider: BxcmViewProvider;

export function activate(context: vscode.ExtensionContext) {
    console.log('BXCM VS Code extension is now active!');

    // Initialize components
    inspector = new Inspector();
    diagnosticCollection = vscode.languages.createDiagnosticCollection('bxcm');
    bxcmViewProvider = new BxcmViewProvider();

    // Register tree view
    const treeView = vscode.window.createTreeView('bxcm.inspectionView', {
        treeDataProvider: bxcmViewProvider
    });

    // Register Custom Editor
    context.subscriptions.push(DbioEditorProvider.register(context));

    // Register commands
    const runInspectionCommand = vscode.commands.registerCommand('bxcm.runInspection', async () => {
        await runFullInspection();
    });

    const showInspectionViewCommand = vscode.commands.registerCommand('bxcm.showInspectionView', () => {
        vscode.commands.executeCommand('bxcm.inspectionView.focus');
    });

    const navigateToViolationCommand = vscode.commands.registerCommand('bxcm.navigateToViolation',
        async (filePath: string, line: number, column: number) => {
            const document = await vscode.workspace.openTextDocument(filePath);
            const editor = await vscode.window.showTextDocument(document);
            const position = new vscode.Position(line, column);
            editor.selection = new vscode.Selection(position, position);
            editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
        }
    );

    const openSettingsCommand = vscode.commands.registerCommand('bxcm.openSettings', () => {
        vscode.commands.executeCommand('workbench.action.openSettings', 'bxcm.inspection');
    });

    const serviceWizardCommand = vscode.commands.registerCommand('bxcm.serviceWizard', () => {
        ServiceWizard.show(context);
    });

    const showActionsCommand = vscode.commands.registerCommand('bxcm.showActions', () => {
        bxcmViewProvider.showActions();
    });

    const newDbioCommand = vscode.commands.registerCommand('bxcm.newDbio', async () => {
        const className = await vscode.window.showInputBox({
            prompt: 'Enter Class Name (e.g., UserDao)',
            placeHolder: 'UserDao'
        });

        if (!className) {
            return;
        }

        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('No workspace open');
            return;
        }

        const rootPath = workspaceFolders[0].uri.fsPath;
        const fileName = `${className}.dbio`;
        const filePath = path.join(rootPath, fileName);

        if (fs.existsSync(filePath)) {
            vscode.window.showErrorMessage(`File ${fileName} already exists`);
            return;
        }

        const initialContent = {
            packageName: '',
            className: className,
            methods: []
        };

        fs.writeFileSync(filePath, JSON.stringify(initialContent, null, 2));

        const document = await vscode.workspace.openTextDocument(filePath);
        await vscode.window.showTextDocument(document);
    });

    // Listen for document open events
    const onDidOpenTextDocument = vscode.workspace.onDidOpenTextDocument(async (document) => {
        if (document.languageId === 'java' && ConfigManager.shouldScanOnOpen() && ConfigManager.isInspectionEnabled()) {
            inspectDocument(document);
        }
    });

    // Listen for document save events
    const onDidSaveTextDocument = vscode.workspace.onDidSaveTextDocument(async (document) => {
        if (document.languageId === 'java' && ConfigManager.shouldScanOnSave() && ConfigManager.isInspectionEnabled()) {
            inspectDocument(document);
        }
    });

    // Listen for document changes (for real-time inspection)
    const onDidChangeTextDocument = vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.languageId === 'java' && ConfigManager.isInspectionEnabled()) {
            inspectDocument(event.document);
        }
    });

    // Listen for configuration changes
    const onDidChangeConfiguration = vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('bxcm.inspection')) {
            inspector.reloadRules();
            // Re-inspect all open Java files
            vscode.workspace.textDocuments.forEach(doc => {
                if (doc.languageId === 'java') {
                    inspectDocument(doc);
                }
            });
        }
    });

    // Inspect already open Java files
    vscode.workspace.textDocuments.forEach(doc => {
        if (doc.languageId === 'java' && ConfigManager.isInspectionEnabled()) {
            inspectDocument(doc);
        }
    });

    context.subscriptions.push(
        runInspectionCommand,
        showInspectionViewCommand,
        navigateToViolationCommand,
        openSettingsCommand,
        serviceWizardCommand,
        showActionsCommand,
        newDbioCommand,
        diagnosticCollection,
        onDidOpenTextDocument,
        onDidSaveTextDocument,
        onDidChangeTextDocument,
        onDidChangeConfiguration,
        treeView
    );
}

function inspectDocument(document: vscode.TextDocument) {
    const violations = inspector.inspectFile(document);

    // Create diagnostics
    const diagnostics: vscode.Diagnostic[] = violations.map(violation => {
        const range = new vscode.Range(
            new vscode.Position(violation.line, violation.column),
            new vscode.Position(violation.line, violation.column + 10) // Highlight a few characters
        );

        const diagnostic = new vscode.Diagnostic(
            range,
            violation.message,
            violation.severity
        );

        diagnostic.source = 'BXCM';
        diagnostic.code = violation.ruleName;
        return diagnostic;
    });

    diagnosticCollection.set(document.uri, diagnostics);

    // Update view with current violations from all documents
    updateViewWithCurrentViolations();
}

async function runFullInspection() {
    vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: "Running BXCM Code Inspection",
        cancellable: false
    }, async (progress) => {
        progress.report({ increment: 0, message: "Scanning Java files..." });

        const results = await inspector.inspectWorkspace();

        // Update diagnostics for all files
        diagnosticCollection.clear();
        for (const [filePath, violations] of results) {
            const uri = vscode.Uri.file(filePath);
            const diagnostics: vscode.Diagnostic[] = violations.map(violation => {
                const range = new vscode.Range(
                    new vscode.Position(violation.line, violation.column),
                    new vscode.Position(violation.line, violation.column + 10)
                );

                const diagnostic = new vscode.Diagnostic(
                    range,
                    violation.message,
                    violation.severity
                );

                diagnostic.source = 'BXCM';
                return diagnostic;
            });

            diagnosticCollection.set(uri, diagnostics);
        }

        // Update view
        bxcmViewProvider.updateResults(results);

        // Show the view
        vscode.commands.executeCommand('bxcm.inspectionView.focus');

        progress.report({ increment: 100, message: "Inspection complete!" });

        const totalViolations = Array.from(results.values()).reduce((sum, v) => sum + v.length, 0);
        vscode.window.showInformationMessage(
            `BXCM Inspection complete: Found ${totalViolations} violation(s) in ${results.size} file(s)`
        );
    });
}

function updateViewWithCurrentViolations() {
    const results = new Map<string, any[]>();

    // Collect all current diagnostics
    diagnosticCollection.forEach((uri, diagnostics) => {
        if (diagnostics.length > 0) {
            const violations = diagnostics.map(d => ({
                line: d.range.start.line,
                column: d.range.start.character,
                message: d.message,
                severity: d.severity,
                ruleName: d.code as string
            }));
            results.set(uri.fsPath, violations);
        }
    });

    bxcmViewProvider.updateResults(results);
}

export function deactivate() {
    if (diagnosticCollection) {
        diagnosticCollection.dispose();
    }
}
