/** SDK 0.1 developer preview. A subset of the existing IBP 1.x backend API.
 * No host source imports or SDK runtime dependency are required by a plugin. */
export interface PluginManifest {
  name: string;
  displayName: string;
  version: string;
  imagebrowser: { version: string };
  permissions: string[];
  main: string;
  frontend?: { entry: string; style?: string };
  sdk: { files: string[] };
  contributes?: {
    commands?: Array<{ id: string; title: string; rendererCallable?: boolean }>;
    routes?: Array<{ path: string; component: string; title: string }>;
    settings?: Array<{ key: string; type: 'string' | 'boolean'; default?: string | boolean; secure?: boolean; description?: string }>;
  };
}
export interface PluginApi {
  pluginId: string;
  manifest: PluginManifest;
  pluginDir: string;
  commands: {
    /** Host prefixes id with pluginId. Renderer calls use the full id. */
    register(id: string, handler: (...args: unknown[]) => unknown | Promise<unknown>, options?: { rendererCallable?: boolean }): void;
  };
  images?: {
    /** Returns paths, not image objects. Requires images:read. */
    getSelected(): Promise<string[]>;
    /** Host metadata shape is not a stable cross-version schema. */
    getMetadata(path: string): Promise<unknown>;
  };
  storage: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void>; delete(key: string): Promise<void> };
  settings: { get(key: string): Promise<unknown>; set(key: string, value: string | boolean): Promise<void> };
  ui: {
    showMessage(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void;
    showDialog(options: { type?: 'none' | 'info' | 'error' | 'question' | 'warning'; title?: string; message: string; detail?: string;
      buttons?: string[]; defaultId?: number; cancelId?: number; noLink?: boolean }): Promise<{ response: number; checkboxChecked: boolean }>;
  };
}
export interface PluginModule { activate(api: PluginApi): void | Promise<void>; deactivate?(): void | Promise<void> }
/** Frontend uses host-provided React and a narrow bridge, never a second React copy. */
export interface PluginRendererBridge { pluginExecuteCommand(id: string, ...args: unknown[]): Promise<unknown> }
