import * as vscode from 'vscode';

export interface InspectionRule {
    name: string;
    check: (content: string, filePath: string) => InspectionViolation[];
}

export interface InspectionViolation {
    line: number;
    column: number;
    message: string;
    severity: vscode.DiagnosticSeverity;
    ruleName: string;
}

export class Inspector {
    private rules: InspectionRule[] = [];

    constructor() {
        this.loadRules();
    }

    private loadRules() {
        // Load prohibited strings rule
        const config = vscode.workspace.getConfiguration('bxcm.inspection');
        const rulesConfig = config.get<any>('rules', { prohibitedStrings: ['sonagii'] });

        if (rulesConfig.prohibitedStrings && Array.isArray(rulesConfig.prohibitedStrings)) {
            this.rules.push({
                name: 'Prohibited Strings',
                check: (content: string, filePath: string) => {
                    const violations: InspectionViolation[] = [];
                    const lines = content.split('\n');

                    for (let i = 0; i < lines.length; i++) {
                        const line = lines[i];
                        for (const prohibitedString of rulesConfig.prohibitedStrings) {
                            const index = line.indexOf(prohibitedString);
                            if (index !== -1) {
                                violations.push({
                                    line: i,
                                    column: index,
                                    message: `[Prohibited Strings] The string "${prohibitedString}" is not allowed in code or comments`,
                                    severity: vscode.DiagnosticSeverity.Error,
                                    ruleName: 'Prohibited Strings'
                                });
                            }
                        }
                    }

                    return violations;
                }
            });
        }
    }

    public reloadRules() {
        this.rules = [];
        this.loadRules();
    }

    public inspectFile(document: vscode.TextDocument): InspectionViolation[] {
        const violations: InspectionViolation[] = [];
        const content = document.getText();
        const filePath = document.uri.fsPath;

        for (const rule of this.rules) {
            const ruleViolations = rule.check(content, filePath);
            violations.push(...ruleViolations);
        }

        return violations;
    }

    public async inspectWorkspace(): Promise<Map<string, InspectionViolation[]>> {
        const results = new Map<string, InspectionViolation[]>();

        // Find all Java files in the workspace
        const javaFiles = await vscode.workspace.findFiles('**/*.java', '**/node_modules/**');

        for (const fileUri of javaFiles) {
            const document = await vscode.workspace.openTextDocument(fileUri);
            const violations = this.inspectFile(document);

            if (violations.length > 0) {
                results.set(fileUri.fsPath, violations);
            }
        }

        return results;
    }
}
