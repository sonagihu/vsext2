import * as vscode from 'vscode';
import { DbioDocument, DbioData, DbioMethod } from './dbioDocument';
import { SqliteRunner } from './sqliteRunner';
import * as path from 'path';

export class DbioEditorProvider implements vscode.CustomTextEditorProvider {
    public static register(context: vscode.ExtensionContext): vscode.Disposable {
        const provider = new DbioEditorProvider(context);
        const providerRegistration = vscode.window.registerCustomEditorProvider(
            'bxcm.dbioEditor',
            provider,
            {
                webviewOptions: {
                    retainContextWhenHidden: true
                }
            }
        );
        return providerRegistration;
    }

    constructor(private readonly context: vscode.ExtensionContext) { }

    public async resolveCustomTextEditor(
        document: vscode.TextDocument,
        webviewPanel: vscode.WebviewPanel,
        _token: vscode.CancellationToken
    ): Promise<void> {
        webviewPanel.webview.options = {
            enableScripts: true
        };

        webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview);

        // Load initial data
        const dbioDoc = DbioDocument.fromJSON(document.getText());
        webviewPanel.webview.postMessage({
            type: 'init',
            data: dbioDoc.getData()
        });

        // Handle messages from webview
        webviewPanel.webview.onDidReceiveMessage(async message => {
            switch (message.type) {
                case 'save':
                    await this.saveDocument(document, message.data);
                    return;
                case 'testSql':
                    await this.testSql(webviewPanel, message.sql);
                    return;
                case 'browseDto':
                    await this.browseDto(webviewPanel, message.dtoType, message.fieldId);
                    return;
                case 'generateSource':
                    await this.generateSource(message.data);
                    return;
            }
        });
    }

    private async saveDocument(document: vscode.TextDocument, data: DbioData): Promise<void> {
        const edit = new vscode.WorkspaceEdit();
        const dbioDoc = new DbioDocument(data);
        const json = dbioDoc.toJSON();

        edit.replace(
            document.uri,
            new vscode.Range(0, 0, document.lineCount, 0),
            json
        );

        await vscode.workspace.applyEdit(edit);
        await document.save();

        vscode.window.showInformationMessage(`Saved: ${data.className}.dbio`);
    }

    private async testSql(webviewPanel: vscode.WebviewPanel, sql: string): Promise<void> {
        const result = await SqliteRunner.executeQuery(sql);
        const formattedResult = SqliteRunner.formatResult(result);

        webviewPanel.webview.postMessage({
            type: 'sqlResult',
            result: formattedResult
        });
    }

    private async browseDto(webviewPanel: vscode.WebviewPanel, dtoType: string, fieldId: string): Promise<void> {
        const javaFiles = await vscode.workspace.findFiles('**/*.java', '**/node_modules/**');

        if (javaFiles.length === 0) {
            vscode.window.showInformationMessage('No Java files found in workspace');
            return;
        }

        const items = javaFiles.map(file => {
            const relativePath = vscode.workspace.asRelativePath(file);
            const fileName = file.path.split('/').pop()?.replace('.java', '') || '';
            return {
                label: fileName,
                description: relativePath
            };
        });

        const selected = await vscode.window.showQuickPick(items, {
            placeHolder: `Select ${dtoType} DTO`
        });

        if (selected) {
            webviewPanel.webview.postMessage({
                type: 'setDto',
                fieldId: fieldId,
                dtoName: selected.label
            });
        }
    }

    private async generateSource(data: DbioData): Promise<void> {
        // TODO: Implement source generation
        vscode.window.showInformationMessage('Source generation not yet implemented');
    }

    private getHtmlForWebview(webview: vscode.Webview): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DBIO Editor</title>
    <style>
        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }
        body {
            font-family: var(--vscode-font-family);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            height: 100vh;
            display: flex;
            flex-direction: column;
        }
        .container {
            display: flex;
            flex: 1;
            overflow: hidden;
        }
        .left-pane {
            width: 30%;
            border-right: 1px solid var(--vscode-panel-border);
            padding: 15px;
            overflow-y: auto;
        }
        .right-pane {
            width: 70%;
            padding: 15px;
            display: flex;
            flex-direction: column;
        }
        .form-group {
            margin-bottom: 12px;
        }
        label {
            display: block;
            margin-bottom: 4px;
            font-weight: bold;
            font-size: 13px;
        }
        input, textarea {
            width: 100%;
            padding: 6px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 2px;
            font-family: var(--vscode-font-family);
        }
        textarea {
            resize: vertical;
            font-family: 'Consolas', 'Courier New', monospace;
        }
        .methods-list {
            margin-top: 15px;
            border: 1px solid var(--vscode-panel-border);
            border-radius: 3px;
            max-height: 200px;
            overflow-y: auto;
        }
        .method-item {
            padding: 8px;
            border-bottom: 1px solid var(--vscode-panel-border);
            cursor: pointer;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .method-item:hover {
            background-color: var(--vscode-list-hoverBackground);
        }
        .method-item.selected {
            background-color: var(--vscode-list-activeSelectionBackground);
            color: var(--vscode-list-activeSelectionForeground);
        }
        .method-item:last-child {
            border-bottom: none;
        }
        button {
            padding: 6px 12px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 2px;
            cursor: pointer;
            font-size: 13px;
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
        button.small {
            padding: 4px 8px;
            font-size: 12px;
        }
        .button-group {
            display: flex;
            gap: 8px;
            margin-top: 10px;
        }
        .dto-input-group {
            display: flex;
            gap: 5px;
            align-items: center;
        }
        .dto-input-group input {
            flex: 1;
        }
        .sql-editor {
            flex: 1;
            margin-bottom: 10px;
        }
        .sql-result {
            height: 200px;
            background-color: var(--vscode-editor-background);
            border: 1px solid var(--vscode-panel-border);
            padding: 10px;
            overflow-y: auto;
            font-family: 'Consolas', 'Courier New', monospace;
            font-size: 12px;
            white-space: pre;
        }
        h3 {
            margin-bottom: 10px;
            font-size: 14px;
        }
        .delete-btn {
            background-color: var(--vscode-errorForeground);
            color: white;
            padding: 2px 6px;
            font-size: 11px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="left-pane">
            <h3>📦 Class Information</h3>
            <div class="form-group">
                <label>Package Name</label>
                <input type="text" id="packageName" placeholder="com.example.dao">
            </div>
            <div class="form-group">
                <label>Class Name</label>
                <input type="text" id="className" placeholder="UserDao">
            </div>

            <h3 style="margin-top: 20px;">🔧 Methods</h3>
            <button onclick="addMethod()" style="width: 100%; margin-bottom: 10px;">+ Add Method</button>
            <div class="methods-list" id="methodsList"></div>

            <div id="methodEditor" style="margin-top: 15px; display: none;">
                <h3>Selected Method</h3>
                <div class="form-group">
                    <label>Method Name</label>
                    <input type="text" id="methodName" placeholder="selectUser">
                </div>
                <div class="form-group">
                    <label>Input DTO</label>
                    <div class="dto-input-group">
                        <input type="text" id="inputDto" placeholder="UserRequest">
                        <button class="secondary small" onclick="browseDto('input', 'inputDto')">📁</button>
                    </div>
                </div>
                <div class="form-group">
                    <label>Output DTO</label>
                    <div class="dto-input-group">
                        <input type="text" id="outputDto" placeholder="UserResponse">
                        <button class="secondary small" onclick="browseDto('output', 'outputDto')">📁</button>
                    </div>
                </div>
                <div class="button-group">
                    <button onclick="saveMethod()">💾 Save Method</button>
                    <button class="secondary" onclick="cancelMethod()">Cancel</button>
                </div>
            </div>
        </div>

        <div class="right-pane">
            <h3>📝 SQL Editor</h3>
            <textarea id="sqlEditor" class="sql-editor" placeholder="SELECT * FROM users WHERE id = ?"></textarea>
            
            <div class="button-group">
                <button onclick="testSql()">🧪 SQL Test</button>
                <button onclick="generateSource()">⚡ Generate Source</button>
                <button class="secondary" onclick="saveDocument()">💾 Save</button>
            </div>

            <h3 style="margin-top: 15px;">📊 Test Results</h3>
            <div class="sql-result" id="sqlResult">No results yet. Click "SQL Test" to execute the query.</div>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let currentData = { packageName: '', className: '', methods: [] };
        let selectedMethodIndex = -1;
        let editingMethodIndex = -1;

        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.type) {
                case 'init':
                    currentData = message.data;
                    loadData();
                    break;
                case 'sqlResult':
                    document.getElementById('sqlResult').textContent = message.result;
                    break;
                case 'setDto':
                    document.getElementById(message.fieldId).value = message.dtoName;
                    break;
            }
        });

        function loadData() {
            document.getElementById('packageName').value = currentData.packageName || '';
            document.getElementById('className').value = currentData.className || '';
            renderMethodsList();
        }

        function renderMethodsList() {
            const list = document.getElementById('methodsList');
            list.innerHTML = '';
            
            currentData.methods.forEach((method, index) => {
                const item = document.createElement('div');
                item.className = 'method-item' + (index === selectedMethodIndex ? ' selected' : '');
                item.innerHTML = \`
                    <span onclick="selectMethod(\${index})">\${method.name}</span>
                    <button class="delete-btn" onclick="deleteMethod(\${index})">🗑️</button>
                \`;
                list.appendChild(item);
            });
        }

        function selectMethod(index) {
            selectedMethodIndex = index;
            const method = currentData.methods[index];
            document.getElementById('sqlEditor').value = method.sql || '';
            renderMethodsList();
        }

        function addMethod() {
            editingMethodIndex = -1;
            document.getElementById('methodEditor').style.display = 'block';
            document.getElementById('methodName').value = '';
            document.getElementById('inputDto').value = '';
            document.getElementById('outputDto').value = '';
        }

        function saveMethod() {
            const method = {
                name: document.getElementById('methodName').value,
                inputDto: document.getElementById('inputDto').value,
                outputDto: document.getElementById('outputDto').value,
                sql: selectedMethodIndex >= 0 ? currentData.methods[selectedMethodIndex].sql : ''
            };

            if (!method.name) {
                alert('Method name is required');
                return;
            }

            if (editingMethodIndex >= 0) {
                currentData.methods[editingMethodIndex] = method;
            } else {
                currentData.methods.push(method);
            }

            document.getElementById('methodEditor').style.display = 'none';
            renderMethodsList();
        }

        function cancelMethod() {
            document.getElementById('methodEditor').style.display = 'none';
        }

        function deleteMethod(index) {
            if (confirm('Delete this method?')) {
                currentData.methods.splice(index, 1);
                if (selectedMethodIndex === index) {
                    selectedMethodIndex = -1;
                    document.getElementById('sqlEditor').value = '';
                }
                renderMethodsList();
            }
        }

        function testSql() {
            const sql = document.getElementById('sqlEditor').value;
            if (!sql.trim()) {
                alert('Please enter SQL query');
                return;
            }
            vscode.postMessage({ type: 'testSql', sql: sql });
        }

        function generateSource() {
            updateCurrentData();
            vscode.postMessage({ type: 'generateSource', data: currentData });
        }

        function saveDocument() {
            updateCurrentData();
            vscode.postMessage({ type: 'save', data: currentData });
        }

        function updateCurrentData() {
            currentData.packageName = document.getElementById('packageName').value;
            currentData.className = document.getElementById('className').value;
            
            if (selectedMethodIndex >= 0) {
                currentData.methods[selectedMethodIndex].sql = document.getElementById('sqlEditor').value;
            }
        }

        function browseDto(dtoType, fieldId) {
            vscode.postMessage({ type: 'browseDto', dtoType: dtoType, fieldId: fieldId });
        }

        // Auto-save SQL when switching methods
        document.getElementById('sqlEditor').addEventListener('blur', () => {
            if (selectedMethodIndex >= 0) {
                currentData.methods[selectedMethodIndex].sql = document.getElementById('sqlEditor').value;
            }
        });
    </script>
</body>
</html>`;
    }
}
