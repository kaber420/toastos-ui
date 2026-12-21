<script setup>
import { getCurrentInstance, onBeforeUnmount, onMounted, ref } from "vue";
import AppStoreSourcesPanel from "@/components/settings/AppStoreSourcesPanel.vue";

const STORAGE_KEY = "toastnms_hidden_stores";

const emit = defineEmits(["refreshAppStore", "refreshSize", "close", "updateHiddenStores"]);
const props = defineProps(["totalApps"]);

const app = getCurrentInstance().proxy;
const subscribe = app.$socket.$subscribe;
const unsubscribe = app.$socket.$unsubscribe;
const sourceDropRef = ref(null);
const storeList = ref([]);
const hiddenUrls = ref(loadHiddenStores());

const PRESET_LABELS = [
	{
		label: "CasaOS Official",
		match: (u) => /icewhaletech\/(casaos-appstore|_appstore)/i.test(u) || /casaos\.app\/store/i.test(u),
	},
	{
		label: "BigBearCasaOS",
		match: (u) => /bigbeartechworld\/big-bear-casaos/i.test(u),
	},
];

function loadHiddenStores() {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? parsed : [];
	} catch (e) {
		return [];
	}
}

function saveHiddenStores(list) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
	} catch (e) {
		// ignore storage quota errors
	}
}

function extractSourceName(rawUrl) {
	const preset = PRESET_LABELS.find((p) => p.match(rawUrl));
	if (preset) {
		return preset.label;
	}
	if (rawUrl.includes("http")) {
		try {
			const parts = new URL(rawUrl).pathname.split("/").filter(Boolean);
			if (parts[0] === "gh" && parts.length >= 2) {
				return parts[1];
			}
			return parts[0] || rawUrl;
		} catch (e) {
			return rawUrl;
		}
	}
	const parts = rawUrl.split("/");
	return parts[parts.length - 1].split(".").slice(0, -1).join(".") || rawUrl;
}

function isStoreVisible(url) {
	return !hiddenUrls.value.includes(url);
}

function toggleStoreVisibility(url, visible) {
	const next = new Set(hiddenUrls.value);
	if (visible) {
		next.delete(url);
	} else {
		next.add(url);
	}
	hiddenUrls.value = Array.from(next);
	saveHiddenStores(hiddenUrls.value);
	emit("updateHiddenStores", hiddenUrls.value);
}

function openSourcesPanel() {
	if (sourceDropRef.value) {
		sourceDropRef.value.toggle();
	}
	app.$buefy.modal.open({
		parent: app,
		component: AppStoreSourcesPanel,
		hasModalCard: true,
		customClass: "account-modal",
		trapFocus: true,
		canCancel: ["escape"],
		scroll: "keep",
		animation: "zoom-in",
		events: {
			close: () => {
				getSourceList();
				emit("refreshAppStore");
			},
		},
	});
}

function getSourceList() {
	app.$openAPI.appManagement.appStore.appStoreList().then((res) => {
		if (res.status === 200) {
			storeList.value = (res.data.data || []).map((item) => ({
				id: item.id,
				url: item.url,
				name: extractSourceName(item.url),
			}));
			const validUrls = new Set(storeList.value.map((s) => s.url));
			const pruned = hiddenUrls.value.filter((u) => validUrls.has(u));
			if (pruned.length !== hiddenUrls.value.length) {
				hiddenUrls.value = pruned;
				saveHiddenStores(hiddenUrls.value);
			}
			emit("updateHiddenStores", hiddenUrls.value);
		}
	});
}

onMounted(() => {
	emit("updateHiddenStores", hiddenUrls.value);
	getSourceList();
	subscribe("app-store:register-end", () => {
		getSourceList();
		emit("refreshAppStore");
	});
});

onBeforeUnmount(() => {
	unsubscribe("app-store:register-end");
});
</script>

<template>
	<div>
		<b-dropdown aria-role="menu" position="is-bottom-left" class="file-dropdown source-dropdown"
			animation="fade1" :close-on-click="false" ref="sourceDropRef">
			<template #trigger="{ active }">
				<b-button icon-pack="casa" :icon-right="active ? 'up-outline' : 'down-outline'">
					{{ props.totalApps }} apps
				</b-button>
			</template>

			<b-dropdown-item v-for="item in storeList" :key="item.url" aria-role="menu-item" custom>
				<div class="is-flex is-align-items-center is-justify-content-space-between">
					<span class="has-text-full-04 one-line mr-2" :title="item.url">{{ item.name }}</span>
					<b-switch size="is-small" :value="isStoreVisible(item.url)"
						@input="(val) => toggleStoreVisibility(item.url, val)" />
				</div>
			</b-dropdown-item>

			<hr class="dropdown-divider">
			<b-dropdown-item @click="openSourcesPanel">
				<span class="one-line">{{ $t("Manage") }}</span>
			</b-dropdown-item>
		</b-dropdown>
	</div>
</template>

<style lang="scss" scoped>
.source-dropdown {
	::v-deep .dropdown-menu {
		min-width: 14rem !important;
	}
}
</style>
