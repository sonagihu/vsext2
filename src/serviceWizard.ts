import * as vscode from 'vscode';
import { CodeGenerator } from './codeGenerator';
import { ServiceConfig } from './templates/serviceTemplate';

export class ServiceWizard {
    private static currentPanel: vscode.WebviewPanel | undefined;

    public static show(context: vscode.ExtensionContext) {
        const columnToShowIn = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (ServiceWizard.currentPanel) {
            ServiceWizard.currentPanel.reveal(columnToShowIn);
            return;
        }

        ServiceWizard.currentPanel = vscode.window.createWebviewPanel(
            'bxcmServiceWizard',
            'BXCM Service Wizard',
            columnToShowIn || vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        ServiceWizard.currentPanel.webview.html = ServiceWizard.getWebviewContent();

        ServiceWizard.currentPanel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'generate':
                        await ServiceWizard.handleGenerate(message.data);
                        return;
                    case 'cancel':
                        ServiceWizard.currentPanel?.dispose();
                        return;
                    case 'browseInputDto':
                        await ServiceWizard.handleBrowseDto('input');
                        return;
                    case 'browseOutputDto':
                        await ServiceWizard.handleBrowseDto('output');
                        return;
                }
            },
            undefined,
            context.subscriptions
        );

        ServiceWizard.currentPanel.onDidDispose(
            () => {
                ServiceWizard.currentPanel = undefined;
            },
            null,
            context.subscriptions
        );
    }

    private static async handleGenerate(data: ServiceConfig) {
        try {
            // Validate input
            if (!data.packageName || !data.serviceClassName || !data.methodName ||
                !data.inputDtoName || !data.outputDtoName) {
                vscode.window.showErrorMessage('All fields are required');
                return;
            }

            // Generate files
            await CodeGenerator.generateServiceFiles(data);

            // Close the wizard
            ServiceWizard.currentPanel?.dispose();
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to generate service: ${error}`);
        }
    }

    private static async handleBrowseDto(dtoType: 'input' | 'output'): Promise<void> {
        try {
            // Find all Java files in the workspace
            const javaFiles = await vscode.workspace.findFiles('**/*.java', '**/node_modules/**');

            if (javaFiles.length === 0) {
                vscode.window.showInformationMessage('No Java files found in workspace');
                return;
            }

            // Create QuickPick items
            const items = javaFiles.map(file => {
                const relativePath = vscode.workspace.asRelativePath(file);
                const fileName = file.path.split('/').pop()?.replace('.java', '') || '';
                return {
                    label: fileName,
                    description: relativePath,
                    filePath: file.fsPath
                };
            });

            // Show QuickPick
            const selected = await vscode.window.showQuickPick(items, {
                placeHolder: `Select ${dtoType === 'input' ? 'Input' : 'Output'} DTO`,
                matchOnDescription: true
            });

            if (selected) {
                // Send the selected DTO name back to the webview
                ServiceWizard.currentPanel?.webview.postMessage({
                    command: 'setDto',
                    dtoType: dtoType,
                    dtoName: selected.label
                });
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to browse files: ${error}`);
        }
    }

    private static getWebviewContent(): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Service Wizard</title>
    <style>
        body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
        }
        h1 {
            color: var(--vscode-foreground);
            margin-bottom: 20px;
        }
        .form-group {
            margin-bottom: 15px;
        }
        label {
            display: block;
            margin-bottom: 5px;
            font-weight: bold;
            color: var(--vscode-foreground);
        }
        input, textarea {
            width: 100%;
            padding: 8px;
            box-sizing: border-box;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 2px;
        }
        input:focus, textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        .button-group {
            margin-top: 20px;
            display: flex;
            gap: 10px;
        }
        button {
            padding: 8px 16px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 2px;
            cursor: pointer;
        }
        button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        button.secondary {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        button.secondary:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .browse-btn {
            padding: 8px 12px;
            min-width: 40px;
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .browse-btn:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .help-text {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-top: 3px;
        }
    </style>
</head>
<body>
    <h1>🧙 Service Wizard</h1>
    <p>Generate Java service class with DTOs</p>
    
    <form id="serviceForm">
        <div class="form-group">
            <label for="packageName">Package Name *</label>
            <input type="text" id="packageName" placeholder="com.example.service" required>
            <div class="help-text">e.g., com.example.service</div>
        </div>

        <div class="form-group">
            <label for="serviceClassName">Service Class Name *</label>
            <input type="text" id="serviceClassName" placeholder="UserService" required>
            <div class="help-text">e.g., UserService</div>
        </div>

        <div class="form-group">
            <label for="serviceDescription">Service Description</label>
            <textarea id="serviceDescription" rows="2" placeholder="User management service"></textarea>
            <div class="help-text">Brief description of the service</div>
        </div>

        <div class="form-group">
            <label for="methodName">Service Method Name *</label>
            <input type="text" id="methodName" placeholder="createUser" required>
            <div class="help-text">e.g., createUser, getUser, updateUser</div>
        </div>

        <div class="form-group">
            <label for="inputDtoName">Input DTO Name *</label>
            <div style="display: flex; gap: 5px;">
                <input type="text" id="inputDtoName" placeholder="CreateUserRequest" required style="flex: 1;">
                <button type="button" class="browse-btn" id="browseInputBtn" title="Browse existing Java files">📁</button>
            </div>
            <div class="help-text">e.g., CreateUserRequest</div>
        </div>

        <div class="form-group">
            <label for="outputDtoName">Output DTO Name *</label>
            <div style="display: flex; gap: 5px;">
                <input type="text" id="outputDtoName" placeholder="CreateUserResponse" required style="flex: 1;">
                <button type="button" class="browse-btn" id="browseOutputBtn" title="Browse existing Java files">📁</button>
            </div>
            <div class="help-text">e.g., CreateUserResponse</div>
        </div>

        <div class="button-group">
            <button type="submit">✨ Generate</button>
            <button type="button" class="secondary" id="cancelBtn">Cancel</button>
        </div>
    </form>

    <script>
        const vscode = acquireVsCodeApi();

        document.getElementById('serviceForm').addEventListener('submit', (e) => {
            e.preventDefault();
            
            const data = {
                packageName: document.getElementById('packageName').value.trim(),
                serviceClassName: document.getElementById('serviceClassName').value.trim(),
                serviceDescription: document.getElementById('serviceDescription').value.trim() || 'Service class',
                methodName: document.getElementById('methodName').value.trim(),
                inputDtoName: document.getElementById('inputDtoName').value.trim(),
                outputDtoName: document.getElementById('outputDtoName').value.trim()
            };

            vscode.postMessage({
                command: 'generate',
                data: data
            });
        });

        document.getElementById('cancelBtn').addEventListener('click', () => {
            vscode.postMessage({
                command: 'cancel'
            });
        });

        document.getElementById('browseInputBtn').addEventListener('click', () => {
            vscode.postMessage({
                command: 'browseInputDto'
            });
        });

        document.getElementById('browseOutputBtn').addEventListener('click', () => {
            vscode.postMessage({
                command: 'browseOutputDto'
            });
        });

        // Listen for messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'setDto') {
                if (message.dtoType === 'input') {
                    document.getElementById('inputDtoName').value = message.dtoName;
                } else if (message.dtoType === 'output') {
                    document.getElementById('outputDtoName').value = message.dtoName;
                }
            }
        });
    </script>
</body>
</html>`;
    }
}
