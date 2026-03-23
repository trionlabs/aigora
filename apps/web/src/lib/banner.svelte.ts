import type { Component } from 'svelte';

let _component = $state<{ component: Component; props: Record<string, any> } | null>(null);

export const bannerStore = {
	get current() {
		return _component;
	},
	set(component: Component, props?: Record<string, any>) {
		_component = { component, props: props ?? {} };
	},
	clear() {
		_component = null;
	}
};
