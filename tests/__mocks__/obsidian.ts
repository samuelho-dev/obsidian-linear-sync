/**
 * Mock Obsidian API for testing
 */

export class Notice {
	constructor(public message: string) {}
}

export class Plugin {
	app!: App;
	manifest!: PluginManifest;

	async loadData(): Promise<unknown> {
		return {};
	}

	async saveData(data: unknown): Promise<void> {
		// Mock implementation
	}
}

export class PluginSettingTab {
	constructor(public app: App, public plugin: Plugin) {}

	display(): void {
		// Mock implementation
	}

	hide(): void {
		// Mock implementation
	}
}

export class Setting {
	constructor(public containerEl: HTMLElement) {}

	setName(name: string): this {
		return this;
	}

	setDesc(desc: string): this {
		return this;
	}

	addText(cb: (text: TextComponent) => unknown): this {
		cb(new TextComponent());
		return this;
	}

	addDropdown(cb: (dropdown: DropdownComponent) => unknown): this {
		cb(new DropdownComponent());
		return this;
	}

	addButton(cb: (button: ButtonComponent) => unknown): this {
		cb(new ButtonComponent());
		return this;
	}
}

export class TextComponent {
	value = '';

	setPlaceholder(placeholder: string): this {
		return this;
	}

	setValue(value: string): this {
		this.value = value;
		return this;
	}

	onChange(cb: (value: string) => unknown): this {
		return this;
	}
}

export class DropdownComponent {
	value = '';
	options: Record<string, string> = {};

	addOption(value: string, display: string): this {
		this.options[value] = display;
		return this;
	}

	setValue(value: string): this {
		this.value = value;
		return this;
	}

	onChange(cb: (value: string) => unknown): this {
		return this;
	}
}

export class ButtonComponent {
	setButtonText(text: string): this {
		return this;
	}

	onClick(cb: () => unknown): this {
		return this;
	}
}

export class TFile {
	constructor(public path: string) {}

	basename = '';
	extension = 'md';
	name = '';
	parent: TFolder | null = null;
	vault!: Vault;
}

export class TFolder {
	constructor(public path: string) {}

	name = '';
	parent: TFolder | null = null;
	children: (TFile | TFolder)[] = [];
}

export class Vault {
	adapter!: FileSystemAdapter;

	async create(path: string, data: string): Promise<TFile> {
		return new TFile(path);
	}

	async modify(file: TFile, data: string): Promise<void> {
		// Mock implementation
	}

	async delete(file: TFile): Promise<void> {
		// Mock implementation
	}

	async read(file: TFile): Promise<string> {
		return '';
	}

	getAbstractFileByPath(path: string): TFile | TFolder | null {
		return null;
	}
}

export class FileSystemAdapter {
	async exists(path: string): Promise<boolean> {
		return false;
	}

	async mkdir(path: string): Promise<void> {
		// Mock implementation
	}

	async list(path: string): Promise<{ files: string[]; folders: string[] }> {
		return { files: [], folders: [] };
	}

	async rmdir(path: string, recursive: boolean): Promise<void> {
		// Mock implementation
	}

	async read(path: string): Promise<string> {
		return '';
	}

	async write(path: string, data: string): Promise<void> {
		// Mock implementation
	}
}

export interface App {
	vault: Vault;
	plugins: {
		plugins: Record<string, unknown>;
	};
}

export interface PluginManifest {
	id: string;
	name: string;
	version: string;
	minAppVersion: string;
	description: string;
	author: string;
}
