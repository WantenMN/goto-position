import { App, PluginSettingTab, SettingDefinitionItem } from 'obsidian';
import GotoPositionPlugin from './main';

interface AppWithSetting extends App {
	setting: {
		openTabById(id: string): void;
		activeTab: {
			searchComponent: {
				inputEl: HTMLInputElement;
			};
			updateHotkeyVisibility?: () => void;
		};
	};
}

function openHotkeySettings(app: App, commandName: string): void {
	const setting = (app as AppWithSetting).setting;
	setting.openTabById('hotkeys');
	const tab = setting.activeTab;
	const input = tab.searchComponent.inputEl;
	input.value = commandName;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	tab.updateHotkeyVisibility?.();
}

export interface GotoPositionSettings {
	showTopButton: boolean;
	showBottomButton: boolean;
	showScrollButton: boolean;
}

export const DEFAULT_SETTINGS: GotoPositionSettings = {
	showTopButton: true,
	showBottomButton: true,
	showScrollButton: true,
};

export class GotoPositionSettingTab extends PluginSettingTab {
	plugin: GotoPositionPlugin;

	constructor(app: App, plugin: GotoPositionPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: 'Top button',
				desc: 'Show a button for the top command in the left ribbon.',
				render: (setting) => {
					setting
						.addButton((button) =>
							button
								.setIcon('command')
								.setClass('goto-position-setting-button')
								.setTooltip('Set a hotkey for the go to top command')
								.onClick(() => openHotkeySettings(this.app, 'Go to top')),
						)
						.addToggle((toggle) =>
							toggle
								.setValue(this.plugin.settings.showTopButton)
								.onChange(async (value) => {
									this.plugin.settings.showTopButton = value;
									await this.plugin.saveSettings();
									this.plugin.updateRibbonIcons();
								}),
						);
				},
			},
			{
				name: 'Bottom button',
				desc: 'Show a button for the bottom command in the left ribbon.',
				render: (setting) => {
					setting
						.addButton((button) =>
							button
								.setIcon('command')
								.setClass('goto-position-setting-button')
								.setTooltip('Set a hotkey for the go to bottom command')
								.onClick(() => openHotkeySettings(this.app, 'Go to bottom')),
						)
						.addToggle((toggle) =>
							toggle
								.setValue(this.plugin.settings.showBottomButton)
								.onChange(async (value) => {
									this.plugin.settings.showBottomButton = value;
									await this.plugin.saveSettings();
									this.plugin.updateRibbonIcons();
								}),
						);
				},
			},
		{
				name: 'Floating jump button',
				desc: 'Show a floating button while scrolling to jump to the top or bottom of the note.',
				render: (setting) => {
					setting.addToggle((toggle) =>
						toggle
							.setValue(this.plugin.settings.showScrollButton)
							.onChange(async (value) => {
								this.plugin.settings.showScrollButton = value;
								await this.plugin.saveSettings();
								this.plugin.updateScrollButton();
							}),
					);
				},
			},
		];
	}
}