import * as vscode from 'vscode';
import { OpenApiTestPanel } from './panel/OpenApiTestPanel';

export function activate(context: vscode.ExtensionContext) {
  console.log('API Client extension activated');

  // Register command to open the panel
  const openCommand = vscode.commands.registerCommand('apiClient.open', () => {
    OpenApiTestPanel.create(context);
  });

  // Register command to open from URL
  const openFromUrlCommand = vscode.commands.registerCommand(
    'apiClient.openFromUrl',
    async () => {
      const url = await vscode.window.showInputBox({
        prompt: 'Enter API URL',
        placeHolder: 'https://api.example.com/endpoint'
      });

      if (url) {
        OpenApiTestPanel.create(context);
        // You can pass the URL to the panel here
      }
    }
  );

  // Register command to import collection
  const importCommand = vscode.commands.registerCommand(
    'apiClient.import',
    async () => {
      const fileUri = await vscode.window.showOpenDialog({
        filters: {
          'Collections': ['json', 'yaml', 'yml']
        }
      });

      if (fileUri && fileUri[0]) {
        // Import collection logic
        vscode.window.showInformationMessage('Importing collection...');
      }
    }
  );

  // Register command to export collection
  const exportCommand = vscode.commands.registerCommand(
    'apiClient.export',
    async () => {
      const fileUri = await vscode.window.showSaveDialog({
        filters: {
          'JSON': ['json'],
          'YAML': ['yaml', 'yml']
        }
      });

      if (fileUri) {
        // Export collection logic
        vscode.window.showInformationMessage('Exporting collection...');
      }
    }
  );

  // Register other commands
  const newRequestCommand = vscode.commands.registerCommand(
    'apiClient.newRequest',
    () => {
      OpenApiTestPanel.create(context);
    }
  );

  context.subscriptions.push(
    openCommand,
    openFromUrlCommand,
    importCommand,
    exportCommand,
    newRequestCommand
  );
}

export function deactivate() {
  console.log('API Client extension deactivated');
}