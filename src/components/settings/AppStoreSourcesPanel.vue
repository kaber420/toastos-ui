<template>
	<div class="modal-card">
		<!-- Modal-Card Header Start -->
		<header class="modal-card-head">
			<div class="is-flex-grow-1">
				<h3 class="title is-header">{{ $t('App Stores') }}</h3>
			</div>
			<b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
		</header>
		<!-- Modal-Card Header End -->

		<!-- Modal-Card Body Start -->
		<section class="modal-card-body">
			<div v-for="preset in PRESET_STORES" :key="preset.key"
				class="is-flex is-align-items-center is-justify-content-space-between py-2 store-row">
				<span class="one-line mr-3">{{ preset.label }}</span>
				<b-switch size="is-small" :value="isPresetEnabled(preset)"
					:disabled="addLoadingState || removeLoadingState"
					@input="(val) => togglePresetStore(preset, val)" />
			</div>

			<template v-if="customStores.length > 0">
				<hr class="my-3">
				<div v-for="item in customStores" :key="item.id"
					class="is-flex is-align-items-center is-justify-content-space-between py-2 store-row">
					<span class="one-line is-flex-grow-1 mr-3" :title="item.url">{{ item.name }}</span>
					<template v-if="confirmDeleteId !== item.id">
						<b-icon class="is-clickable" custom-size="casa-16px" icon="trash-outline" pack="casa"
							@click.native="confirmDeleteId = item.id" />
					</template>
					<template v-else>
						<b-icon class="is-clickable mr-2" custom-size="casa-16px" icon="close-outline" pack="casa"
							@click.native="confirmDeleteId = -1" />
						<b-icon class="is-clickable has-text-danger" custom-size="casa-16px" icon="check-outline"
							pack="casa" @click.native="unregisterAppStore(item.id)" />
					</template>
				</div>
			</template>

			<hr class="my-3">
			<b-field class="mb-0" expanded>
				<b-input v-model="url" :disabled="addLoadingState" placeholder="https://.../store.zip"
					@keyup.enter.native="registerAppStore(url)" />
				<p class="control">
					<b-button type="is-primary" :loading="addLoadingState" :disabled="!url.trim()"
						@click="registerAppStore(url)">
						{{ $t('Add') }}
					</b-button>
				</p>
			</b-field>
		</section>
		<!-- Modal-Card Body End -->

		<!-- Modal-Card Footer Start -->
		<footer class="modal-card-foot is-flex is-align-items-center">
			<div class="is-flex-grow-1"></div>
			<b-button :label="$t('Close')" rounded @click="$emit('close')" />
		</footer>
		<!-- Modal-Card Footer End -->
		<b-loading v-model="isLoading" :is-full-page="false"></b-loading>
	</div>
</template>

<script>
const PRESET_STORES = [
	{
		key: "casaos",
		label: "CasaOS Official",
		url: "https://cdn.jsdelivr.net/gh/IceWhaleTech/CasaOS-AppStore@gh-pages/store/main.zip",
		match: (u) => /icewhaletech\/(casaos-appstore|_appstore)/i.test(u) || /casaos\.app\/store/i.test(u),
	},
	{
		key: "bigbear",
		label: "BigBearCasaOS",
		url: "https://github.com/bigbeartechworld/big-bear-casaos/archive/refs/heads/master.zip",
		match: (u) => /bigbeartechworld\/big-bear-casaos/i.test(u),
	},
];

function extractSourceName(rawUrl) {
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

export default {
	name: "app-store-sources-panel",
	data() {
		return {
			PRESET_STORES,
			isLoading: false,
			addLoadingState: false,
			removeLoadingState: false,
			registeredStores: [],
			url: "",
			confirmDeleteId: -1,
		};
	},
	computed: {
		customStores() {
			return this.registeredStores
				.filter((item) => !this.PRESET_STORES.some(
					(preset) => preset.match(item.url) || item.url.toLowerCase() === preset.url.toLowerCase()
				))
				.map((item) => ({
					id: item.id,
					url: item.url,
					name: extractSourceName(item.url),
				}));
		},
	},
	mounted() {
		this.getSourceList();
		this.$socket.$subscribe("app-store:register-end", this.onRegisterEnd);
		this.$socket.$subscribe("app-store:register-error", this.onRegisterError);
	},
	beforeDestroy() {
		this.$socket.$unsubscribe("app-store:register-end");
		this.$socket.$unsubscribe("app-store:register-error");
	},
	methods: {
		onRegisterEnd() {
			this.$buefy.toast.open({
				message: "App store source updated.",
				duration: 4000,
				type: "is-success",
			});
			this.url = "";
			this.addLoadingState = false;
			this.getSourceList();
		},
		onRegisterError() {
			this.$buefy.toast.open({
				message: "Failed to update app store source.",
				duration: 5000,
				type: "is-warning",
			});
			this.addLoadingState = false;
		},
		findRegisteredPreset(preset) {
			return this.registeredStores.find(
				(item) => preset.match(item.url) || item.url.toLowerCase() === preset.url.toLowerCase()
			);
		},
		isPresetEnabled(preset) {
			return Boolean(this.findRegisteredPreset(preset));
		},
		togglePresetStore(preset, enabled) {
			if (this.addLoadingState || this.removeLoadingState) {
				return;
			}
			const existing = this.findRegisteredPreset(preset);
			if (enabled && !existing) {
				this.registerAppStore(preset.url);
			} else if (!enabled && existing) {
				this.unregisterAppStore(existing.id);
			}
		},
		getSourceList() {
			this.isLoading = true;
			this.$openAPI.appManagement.appStore.appStoreList()
				.then((res) => {
					if (res.status === 200) {
						this.registeredStores = (res.data.data || []).map((item) => ({
							id: item.id,
							url: item.url,
						}));
					}
				})
				.catch((err) => {
					const message = err?.response?.data?.message || "Failed to load app stores.";
					this.$buefy.toast.open({
						message,
						duration: 5000,
						type: "is-danger",
					});
				})
				.finally(() => {
					this.isLoading = false;
				});
		},
		registerAppStore(rawUrl) {
			const trimmed = (rawUrl || "").trim();
			if (!trimmed) {
				return;
			}
			this.addLoadingState = true;
			this.$openAPI.appManagement.appStore.registerAppStore(trimmed)
				.catch((err) => {
					const message = err?.response?.data?.message || "Failed to add app store source.";
					this.$buefy.toast.open({
						message,
						duration: 5000,
						type: "is-danger",
					});
					this.addLoadingState = false;
					this.getSourceList();
				});
		},
		unregisterAppStore(id) {
			this.removeLoadingState = true;
			this.$openAPI.appManagement.appStore.unregisterAppStore(id)
				.then((res) => {
					if (res.status === 200) {
						this.$buefy.toast.open({
							message: "App store source removed.",
							duration: 3000,
							type: "is-success",
						});
						this.getSourceList();
					}
				})
				.catch((err) => {
					const message = err?.response?.data?.message || "Failed to remove app store source.";
					this.$buefy.toast.open({
						message,
						duration: 5000,
						type: "is-danger",
					});
					this.getSourceList();
				})
				.finally(() => {
					this.confirmDeleteId = -1;
					this.removeLoadingState = false;
				});
		},
	},
};
</script>

<style lang="scss" scoped>
.store-row {
	min-height: 2.25rem;
}
</style>
