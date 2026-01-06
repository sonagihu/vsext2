# BXCM VS Code Extension

A VS Code extension for Java code inspection with customizable rules.

## Features

- **Automatic Code Inspection**: Automatically scans Java files when opened or saved
- **Prohibited String Detection**: Detects prohibited strings in code and comments
- **Custom View Panel**: Displays inspection results in a dedicated panel
- **Configurable Rules**: Manage inspection rules through VS Code settings
- **Real-time Diagnostics**: Shows errors directly in the editor

## Usage

### Running Inspection

1. Open a Java project in VS Code
2. Open Command Palette (`Ctrl+Shift+P` or `Cmd+Shift+P`)
3. Run command: `BXCM: Run Code Inspection`
4. View results in the BXCM panel (bottom panel area)

### Configuration

Configure inspection rules in VS Code settings:

```json
{
  "bxcm.inspection.enabled": true,
  "bxcm.inspection.scanOnSave": true,
  "bxcm.inspection.scanOnOpen": true,
  "bxcm.inspection.rules": {
    "prohibitedStrings": ["sonagii"]
  }
}
```

## Development

### Prerequisites

- Node.js and npm
- VS Code

### Setup

```bash
npm install
npm run compile
```

### Running the Extension

1. Press `F5` to open a new VS Code window with the extension loaded
2. Open a Java project
3. Test the inspection features

## License

MIT
