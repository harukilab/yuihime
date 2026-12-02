import { Sparkles, Brain, Terminal, Monitor } from 'lucide-react';

export interface TabDefinition {
  id: string;
  title: string;
  icon?: any;
  componentType: 'stage' | 'settings' | 'custom';
  sectionId?: string | null;
  subTabId?: string | null;
}

export class TabRegistry {
  private static tabs: TabDefinition[] = [
    { id: 'stage', title: 'Stage', icon: Sparkles, componentType: 'stage' },
    { id: 'console', title: 'Console', icon: Terminal, componentType: 'settings', sectionId: 'logs' },
    { id: 'archive', title: 'Archive', icon: Brain, componentType: 'settings', sectionId: 'memory', subTabId: 'archive' },
    { id: 'settings', title: 'Settings', icon: Monitor, componentType: 'settings' }
  ];

  public static getTabs(): TabDefinition[] {
    return [...this.tabs];
  }

  public static getTab(id: string): TabDefinition | undefined {
    return this.tabs.find(t => t.id === id);
  }

  public static registerTab(tab: TabDefinition) {
    if (this.tabs.some(t => t.id === tab.id)) {
      this.tabs = this.tabs.filter(t => t.id !== tab.id);
    }
    this.tabs.push(tab);
  }
}
