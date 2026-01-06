import Database from 'better-sqlite3';
import * as vscode from 'vscode';

export interface SqlResult {
    success: boolean;
    data?: any[];
    error?: string;
    rowCount?: number;
}

export class SqliteRunner {
    private static dbPath: string = 'D:/devhome/repositories/fwvs/spapp/spapp.db';

    public static async executeQuery(sql: string): Promise<SqlResult> {
        let db: Database.Database | null = null;

        try {
            // Open database connection
            db = new Database(this.dbPath, { readonly: true });

            // Prepare and execute the query
            const stmt = db.prepare(sql);

            // Determine if it's a SELECT query or other
            const trimmedSql = sql.trim().toUpperCase();

            if (trimmedSql.startsWith('SELECT')) {
                const rows = stmt.all();
                return {
                    success: true,
                    data: rows,
                    rowCount: rows.length
                };
            } else {
                // For INSERT, UPDATE, DELETE, etc.
                const info = stmt.run();
                return {
                    success: true,
                    data: [],
                    rowCount: info.changes
                };
            }
        } catch (error: any) {
            return {
                success: false,
                error: error.message || String(error)
            };
        } finally {
            if (db) {
                db.close();
            }
        }
    }

    public static formatResult(result: SqlResult): string {
        if (!result.success) {
            return `❌ Error: ${result.error}`;
        }

        if (!result.data || result.data.length === 0) {
            return `✅ Query executed successfully. ${result.rowCount || 0} row(s) affected.`;
        }

        // Format as table
        const rows = result.data;
        const columns = Object.keys(rows[0]);

        let output = `✅ Query executed successfully. ${rows.length} row(s) returned.\n\n`;

        // Header
        output += columns.join(' | ') + '\n';
        output += columns.map(() => '---').join(' | ') + '\n';

        // Rows
        for (const row of rows) {
            output += columns.map(col => String(row[col] ?? '')).join(' | ') + '\n';
        }

        return output;
    }
}
