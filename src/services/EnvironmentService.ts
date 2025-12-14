import * as vscode from 'vscode';
import { Environment } from '../panel/types';

export class EnvironmentService {
  constructor(private context: vscode.ExtensionContext) {}

  async getEnvironments(): Promise<Environment[]> {
    return this.context.globalState.get<Environment[]>('environments', []);
  }

  async getActiveEnvironment(): Promise<Environment | null> {
    const environments = await this.getEnvironments();
    return environments.find(e => e.isActive) || null;
  }

  async saveEnvironment(environment: Environment): Promise<void> {
    const environments = await this.getEnvironments();
    const index = environments.findIndex(e => e.id === environment.id);
    
    if (index >= 0) {
      environments[index] = environment;
    } else {
      environments.push(environment);
    }
    
    await this.context.globalState.update('environments', environments);
  }

  async setActiveEnvironment(id: string): Promise<void> {
    const environments = await this.getEnvironments();
    environments.forEach(env => {
      env.isActive = env.id === id;
    });
    
    await this.context.globalState.update('environments', environments);
  }

  async deleteEnvironment(id: string): Promise<void> {
    const environments = await this.getEnvironments();
    const filtered = environments.filter(e => e.id !== id);
    
    await this.context.globalState.update('environments', filtered);
  }

  async resolveVariables(text: string, env: Environment): Promise<string> {
    return text.replace(/\{\{(.+?)\}\}/g, (_, key) => {
      return env.variables[key] || '';
    });
  }
}