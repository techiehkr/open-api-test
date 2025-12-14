import * as vscode from 'vscode';
import { Collection, CollectionItem } from '../panel/types';
import * as uuid from 'uuid';

export class CollectionService {
  constructor(private context: vscode.ExtensionContext) {}

  async getCollections(): Promise<Collection[]> {
    return this.context.globalState.get<Collection[]>('collections', []);
  }

  async createCollection(name: string): Promise<Collection> {
    const collections = await this.getCollections();
    const collection: Collection = {
      id: uuid.v4(),
      name,
      items: []
    };
    
    collections.push(collection);
    await this.context.globalState.update('collections', collections);
    
    return collection;
  }

  async saveRequest(collectionId: string, request: any, name: string): Promise<void> {
    const collections = await this.getCollections();
    const collection = collections.find(c => c.id === collectionId);
    
    if (!collection) {
      throw new Error('Collection not found');
    }
    
    const item: CollectionItem = {
      id: uuid.v4(),
      name,
      request
    };
    
    collection.items.push(item);
    await this.context.globalState.update('collections', collections);
  }

  async deleteCollection(id: string): Promise<void> {
    const collections = await this.getCollections();
    const filtered = collections.filter(c => c.id !== id);
    
    await this.context.globalState.update('collections', filtered);
  }

  async exportCollection(id: string, format: 'json' | 'yaml'): Promise<string> {
    const collections = await this.getCollections();
    const collection = collections.find(c => c.id === id);
    
    if (!collection) {
      throw new Error('Collection not found');
    }
    
    if (format === 'json') {
      return JSON.stringify(collection, null, 2);
    } else {
      const yaml = require('js-yaml');
      return yaml.dump(collection);
    }
  }

  async importCollection(data: string, format: 'json' | 'yaml'): Promise<Collection> {
    let collection: Collection;
    
    if (format === 'json') {
      collection = JSON.parse(data);
    } else {
      const yaml = require('js-yaml');
      collection = yaml.load(data);
    }
    
    collection.id = uuid.v4();
    
    const collections = await this.getCollections();
    collections.push(collection);
    await this.context.globalState.update('collections', collections);
    
    return collection;
  }
}