<template>
	<div class="modal-card network-panel-card">
		<!-- Header -->
		<header class="modal-card-head">
			<div class="is-flex-grow-1">
				<h3 class="title is-header">{{ $t('Network Settings') }}</h3>
			</div>
			<b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
		</header>

		<!-- Body -->
		<section class="modal-card-body">
			<b-tabs v-model="activeTab" :animated="false">
				<!-- Tab 1: IP Configuration -->
				<b-tab-item :label="$t('IP Configuration')">
					<div v-if="interfaces.length > 0" class="pt-2">
						<!-- Interface Selector -->
						<b-field :label="$t('Interface')">
							<b-select v-model="selectedInterfaceIndex" expanded @input="onInterfaceChange">
								<option v-for="(iface, index) in interfaces" :key="iface.interface" :value="index">
									{{ iface.interface }} ({{ iface.mac || 'No MAC' }})
								</option>
							</b-select>
						</b-field>

						<!-- Protocol Mode -->
						<b-field :label="$t('Configuration Mode')">
							<div class="block">
								<b-radio v-model="ipForm.mode" native-value="dhcp" name="mode">
									{{ $t('DHCP (Automatic)') }}
								</b-radio>
								<b-radio v-model="ipForm.mode" class="ml-4" native-value="static" name="mode">
									{{ $t('Static IP') }}
								</b-radio>
							</div>
						</b-field>

						<!-- Static IP Fields -->
						<template v-if="ipForm.mode === 'static'">
							<b-field :label="$t('IP Address')" :message="errors.ip" :type="{ 'is-danger': !!errors.ip }">
								<b-input v-model="ipForm.ip_address" placeholder="192.168.1.100" @input="errors.ip = ''" />
							</b-field>

							<b-field :label="$t('Subnet Mask')" :message="errors.subnet" :type="{ 'is-danger': !!errors.subnet }">
								<b-input v-model="ipForm.subnet_mask" placeholder="255.255.255.0" @input="errors.subnet = ''" />
							</b-field>

							<b-field :label="$t('Gateway')" :message="errors.gateway" :type="{ 'is-danger': !!errors.gateway }">
								<b-input v-model="ipForm.gateway" placeholder="192.168.1.1" @input="errors.gateway = ''" />
							</b-field>

							<b-field :label="$t('DNS Servers')">
								<b-input v-model="ipForm.dns" placeholder="1.1.1.1, 8.8.8.8" />
							</b-field>
						</template>

						<!-- Apply IP Configuration Button -->
						<div class="is-flex is-justify-content-flex-end mt-4">
							<b-button :loading="isSavingIp" rounded type="is-primary" @click="saveIpConfig">
								{{ $t('Apply Changes') }}
							</b-button>
						</div>
					</div>

					<div v-else class="has-text-centered py-5 has-text-grey">
						{{ $t('No network interfaces found') }}
					</div>
				</b-tab-item>

				<!-- Tab 2: Host Network Features -->
				<b-tab-item :label="$t('Host Network')">
					<div class="pt-2 host-features">
						<!-- Port 53 Toggle -->
						<div class="feature-item p-4 mb-4">
							<div class="is-flex is-align-items-center is-justify-content-space-between">
								<div class="mr-3">
									<div class="is-flex is-align-items-center">
										<h4 class="title is-6 mb-0">{{ $t('Free Port 53 (DNS Stub)') }}</h4>
										<b-tag v-if="features.port53_in_use_by_container" class="ml-2" type="is-warning">
											{{ $t('Container Active') }}
										</b-tag>
										<b-tag v-else-if="features.port53_free" class="ml-2" type="is-success">
											{{ $t('Port Free') }}
										</b-tag>
										<b-tag v-else class="ml-2" type="is-info">
											{{ $t('systemd-resolved') }}
										</b-tag>
									</div>
									<p class="is-size-7 has-text-grey mt-1">
										{{ $t('Allows Pi-hole or AdGuard Home containers to bind DNS port 53 directly.') }}
									</p>
								</div>
								<b-switch :disabled="isTogglingPort53 || (features.port53_in_use_by_container && features.port53_free)"
									:value="features.port53_free" type="is-primary" @input="togglePort53" />
							</div>
						</div>

						<!-- IP Forwarding & TCP BBR Toggle -->
						<div class="feature-item p-4">
							<div class="is-flex is-align-items-center is-justify-content-space-between">
								<div class="mr-3">
									<div class="is-flex is-align-items-center">
										<h4 class="title is-6 mb-0">{{ $t('IP Forwarding & TCP BBR') }}</h4>
										<b-tag v-if="features.ip_forward" class="ml-2" type="is-success">
											{{ $t('Enabled') }}
										</b-tag>
										<b-tag v-else class="ml-2" type="is-light">
											{{ $t('Disabled') }}
										</b-tag>
									</div>
									<p class="is-size-7 has-text-grey mt-1">
										{{ $t('Enables IPv4 routing and Google BBR congestion control.') }}
									</p>
								</div>
								<b-switch :disabled="isTogglingForward" :value="features.ip_forward" type="is-primary"
									@input="toggleIpForward" />
							</div>
						</div>
					</div>
				</b-tab-item>
			</b-tabs>
		</section>

		<!-- Footer -->
		<footer class="modal-card-foot is-flex is-justify-content-flex-end">
			<b-button :label="$t('Close')" rounded @click="$emit('close')" />
		</footer>

		<b-loading v-model="isLoading" :is-full-page="false" />
	</div>
</template>

<script>
const IP_REGEX = /^(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)$/;

export default {
	name: 'NetworkManagerPanel',
	data() {
		return {
			activeTab: 0,
			isLoading: false,
			isSavingIp: false,
			isTogglingPort53: false,
			isTogglingForward: false,
			interfaces: [],
			selectedInterfaceIndex: 0,
			ipForm: {
				interface: '',
				mode: 'dhcp',
				ip_address: '',
				subnet_mask: '',
				gateway: '',
				dns: ''
			},
			errors: {
				ip: '',
				subnet: '',
				gateway: ''
			},
			features: {
				port53_free: false,
				port53_in_use_by_container: false,
				ip_forward: false,
				bbr_enabled: false
			}
		};
	},
	mounted() {
		this.fetchData();
	},
	methods: {
		async fetchData() {
			this.isLoading = true;
			try {
				await Promise.all([this.loadNetworkConfig(), this.loadNetworkFeatures()]);
			} catch (err) {
				console.error('Failed to load network data:', err);
			} finally {
				this.isLoading = false;
			}
		},

		async loadNetworkConfig() {
			try {
				const res = await this.$api.sys.getNetworkConfig();
				if (res.data.success === 200 && Array.isArray(res.data.data)) {
					this.interfaces = res.data.data;
					if (this.interfaces.length > 0) {
						this.syncFormWithInterface(this.selectedInterfaceIndex);
					}
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: this.$t('Failed to load network interfaces'),
					type: 'is-danger'
				});
			}
		},

		async loadNetworkFeatures() {
			try {
				const res = await this.$api.sys.getNetworkFeatures();
				if (res.data.success === 200 && res.data.data) {
					this.features = res.data.data;
				}
			} catch (err) {
				console.error('Failed to load host network features:', err);
			}
		},

		onInterfaceChange(index) {
			this.syncFormWithInterface(index);
		},

		syncFormWithInterface(index) {
			const item = this.interfaces[index];
			if (!item) return;
			this.ipForm = {
				interface: item.interface,
				mode: item.mode || 'dhcp',
				ip_address: item.ip_address || '',
				subnet_mask: item.subnet_mask || '255.255.255.0',
				gateway: item.gateway || '',
				dns: item.dns || ''
			};
			this.errors = { ip: '', subnet: '', gateway: '' };
		},

		validateForm() {
			let valid = true;
			this.errors = { ip: '', subnet: '', gateway: '' };

			if (this.ipForm.mode === 'static') {
				if (!this.ipForm.ip_address || !IP_REGEX.test(this.ipForm.ip_address)) {
					this.errors.ip = this.$t('Please enter a valid IPv4 address');
					valid = false;
				}
				if (!this.ipForm.subnet_mask || !IP_REGEX.test(this.ipForm.subnet_mask)) {
					this.errors.subnet = this.$t('Please enter a valid subnet mask');
					valid = false;
				}
				if (!this.ipForm.gateway || !IP_REGEX.test(this.ipForm.gateway)) {
					this.errors.gateway = this.$t('Please enter a valid gateway IP');
					valid = false;
				}
			}
			return valid;
		},

		saveIpConfig() {
			if (!this.validateForm()) return;

			const currentHost = window.location.hostname;
			const isIpChanging = this.ipForm.mode === 'static' && this.ipForm.ip_address !== currentHost;

			if (isIpChanging) {
				this.$buefy.dialog.confirm({
					title: this.$t('Change IP Address'),
					message: this.$t('The web interface will be accessible at the new IP address. Continue?'),
					type: 'is-warning',
					confirmText: this.$t('OK'),
					cancelText: this.$t('Cancel'),
					onConfirm: () => this.applyIpConfig(true)
				});
			} else {
				this.applyIpConfig(false);
			}
		},

		async applyIpConfig(redirectAfter) {
			this.isSavingIp = true;
			try {
				const payload = {
					interface: this.ipForm.interface,
					mode: this.ipForm.mode,
					ip_address: this.ipForm.ip_address,
					subnet_mask: this.ipForm.subnet_mask,
					gateway: this.ipForm.gateway,
					dns: this.ipForm.dns
				};
				const res = await this.$api.sys.updateNetworkConfig(payload);
				if (res.data.success === 200) {
					this.$buefy.toast.open({
						message: this.$t('Network settings saved successfully'),
						type: 'is-success'
					});
					await this.loadNetworkConfig();

					if (redirectAfter) {
						const port = window.location.port ? `:${window.location.port}` : '';
						const protocol = window.location.protocol;
						const newUrl = `${protocol}//${this.ipForm.ip_address}${port}`;
						setTimeout(() => {
							window.location.href = newUrl;
						}, 3000);
					}
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to save network settings'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to save network settings'),
					type: 'is-danger'
				});
			} finally {
				this.isSavingIp = false;
			}
		},

		togglePort53(val) {
			if (!val && this.features.port53_in_use_by_container) {
				this.$buefy.toast.open({
					message: this.$t('Port 53 is used by a container. Stop the container first.'),
					type: 'is-warning'
				});
				return;
			}

			const confirmMsg = val
				? this.$t('Freeing port 53 will stop systemd-resolved DNS stub listener. Continue?')
				: this.$t('Restoring systemd-resolved DNS stub listener. Continue?');

			this.$buefy.dialog.confirm({
				title: this.$t('Free Port 53 (DNS Stub)'),
				message: confirmMsg,
				type: 'is-dark',
				confirmText: this.$t('OK'),
				cancelText: this.$t('Cancel'),
				onConfirm: () => this.applyPort53(val)
			});
		},

		async applyPort53(val) {
			this.isTogglingPort53 = true;
			try {
				const res = await this.$api.sys.updateNetworkFeatures({ port53_free: val });
				if (res.data.success === 200) {
					this.features = res.data.data;
					this.$buefy.toast.open({
						message: this.$t('Port 53 configuration updated'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to update Port 53 configuration'),
						type: 'is-danger'
					});
					await this.loadNetworkFeatures();
				}
			} catch (err) {
				if (err.response?.status === 409) {
					this.$buefy.toast.open({
						message: this.$t('Port 53 is used by a container'),
						type: 'is-warning'
					});
				} else {
					this.$buefy.toast.open({
						message: err.response?.data?.message || this.$t('Failed to update Port 53 configuration'),
						type: 'is-danger'
					});
				}
				await this.loadNetworkFeatures();
			} finally {
				this.isTogglingPort53 = false;
			}
		},

		async toggleIpForward(val) {
			this.isTogglingForward = true;
			try {
				const res = await this.$api.sys.updateNetworkFeatures({ ip_forward: val });
				if (res.data.success === 200) {
					this.features = res.data.data;
					this.$buefy.toast.open({
						message: this.$t('Routing settings updated'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to update routing settings'),
						type: 'is-danger'
					});
					await this.loadNetworkFeatures();
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to update routing settings'),
					type: 'is-danger'
				});
				await this.loadNetworkFeatures();
			} finally {
				this.isTogglingForward = false;
			}
		}
	}
};
</script>

<style lang="scss" scoped>
.network-panel-card {
	max-width: 600px;
	width: 100%;

	.feature-item {
		background: rgba(120, 120, 120, 0.08);
		border-radius: 8px;
	}
}
</style>

