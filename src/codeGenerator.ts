import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { ServiceConfig, ServiceTemplate } from './templates/serviceTemplate';

export class CodeGenerator {

    public static async generateServiceFiles(config: ServiceConfig): Promise<void> {
        const workspaceFolders = vscode.workspace.workspaceFolders;

        if (!workspaceFolders || workspaceFolders.length === 0) {
            vscode.window.showErrorMessage('No workspace folder is open');
            return;
        }

        const workspaceRoot = workspaceFolders[0].uri.fsPath;

        // Convert package name to directory path (e.g., "a.b.c" -> "a/b/c")
        const packagePath = config.packageName.replace(/\./g, path.sep);

        // Determine base source directory
        const srcDir = await this.findOrCreateSourceDirectory(workspaceRoot);
        const baseDir = path.join(srcDir, packagePath);
        const dtoDir = path.join(baseDir, 'dto');

        // Create directories
        this.ensureDirectoryExists(baseDir);
        this.ensureDirectoryExists(dtoDir);

        // Generate files
        const serviceFile = path.join(baseDir, `${config.serviceClassName}.java`);
        const inputDtoFile = path.join(dtoDir, `${config.inputDtoName}.java`);
        const outputDtoFile = path.join(dtoDir, `${config.outputDtoName}.java`);

        // Write files
        fs.writeFileSync(serviceFile, ServiceTemplate.generateServiceClass(config), 'utf8');
        fs.writeFileSync(inputDtoFile, ServiceTemplate.generateInputDto(config), 'utf8');
        fs.writeFileSync(outputDtoFile, ServiceTemplate.generateOutputDto(config), 'utf8');

        // Open the service file
        const document = await vscode.workspace.openTextDocument(serviceFile);
        await vscode.window.showTextDocument(document);

        vscode.window.showInformationMessage(
            `Generated: ${config.serviceClassName}.java, ${config.inputDtoName}.java, ${config.outputDtoName}.java`
        );
    }

    private static async findOrCreateSourceDirectory(workspaceRoot: string): Promise<string> {
        // Common Java source directories
        const possibleDirs = [
            path.join(workspaceRoot, 'src', 'main', 'java'),
            path.join(workspaceRoot, 'src'),
            workspaceRoot
        ];

        // Find existing source directory
        for (const dir of possibleDirs) {
            if (fs.existsSync(dir)) {
                return dir;
            }
        }

        // Create default structure
        const defaultDir = path.join(workspaceRoot, 'src', 'main', 'java');
        this.ensureDirectoryExists(defaultDir);
        return defaultDir;
    }

    private static ensureDirectoryExists(dirPath: string): void {
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }
    }
}
