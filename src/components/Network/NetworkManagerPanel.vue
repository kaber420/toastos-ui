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

				<!-- Tab 3: ZeroTier -->
				<b-tab-item :label="$t('ZeroTier')">
					<div class="pt-2">
						<div v-if="!zt.installed" class="has-text-centered py-5 has-text-grey">
							<p class="mb-3">{{ $t('ZeroTier service is not installed on this host.') }}</p>
							<b-button type="is-primary" rounded size="is-small" :loading="isInstallingZt"
								:disabled="isInstallingZt" @click="installZeroTier">
								{{ $t('Install ZeroTier') }}
							</b-button>
						</div>

						<template v-else>
							<!-- Node & Service Status -->
							<div class="feature-item p-4 mb-4">
								<div class="is-flex is-align-items-center is-justify-content-space-between">
									<div class="is-flex is-align-items-center">
										<h4 class="title is-6 mb-0">{{ $t('ZeroTier') }}</h4>
										<b-tag v-if="!zt.running" class="ml-2" type="is-light">
											{{ $t('Stopped') }}
										</b-tag>
										<b-tag v-else-if="zt.online" class="ml-2" type="is-success">
											{{ $t('Online') }}
										</b-tag>
										<b-tag v-else class="ml-2" type="is-warning">
											{{ $t('Connecting') }}
										</b-tag>
									</div>
									<div class="is-flex is-align-items-center">
										<b-button class="mr-2" icon-left="restart-outline" icon-pack="casa" rounded size="is-small"
											:loading="isRefreshingZt" @click="refreshZeroTier" />
										<b-switch :disabled="isTogglingZtService" :value="zt.running" type="is-primary"
											@input="toggleZtService" />
									</div>
								</div>

								<div v-if="zt.node_id" class="is-flex is-align-items-center mt-3 is-size-7">
									<span class="has-text-grey mr-2">{{ $t('Node ID') }}:</span>
									<code class="zt-mono mr-2">{{ zt.node_id }}</code>
									<b-button icon-left="copy-outline" icon-pack="casa" rounded size="is-small" type="is-light"
										@click="copyText(zt.node_id)" />
								</div>
							</div>

							<!-- Join Network Form -->
							<template v-if="zt.running">
								<b-field :label="$t('Join Network')" :message="ztJoinError" :type="{ 'is-danger': !!ztJoinError }">
									<b-field expanded>
										<b-input v-model="ztNetworkInput" expanded maxlength="16" placeholder="16-digit Network ID"
											@input="ztJoinError = ''" @keyup.native.enter="joinZtNetwork" />
										<p class="control">
											<b-button :loading="isJoiningZt" type="is-primary" @click="joinZtNetwork">
												{{ $t('Join') }}
											</b-button>
										</p>
									</b-field>
								</b-field>

								<!-- Networks List -->
								<div v-if="zt.networks.length === 0" class="has-text-centered py-4 has-text-grey is-size-7">
									{{ $t('No active networks') }}
								</div>

								<div v-for="net in zt.networks" :key="net.id" class="feature-item p-4 mb-3">
									<div class="is-flex is-align-items-center is-justify-content-space-between">
										<div class="is-flex is-align-items-center is-flex-wrap-wrap">
											<h4 class="title is-6 mb-0 mr-2">{{ net.name || $t('Unnamed Network') }}</h4>
											<b-tag v-if="net.status === 'OK'" type="is-success">OK</b-tag>
											<b-tag v-else-if="net.status === 'ACCESS_DENIED'" type="is-warning">ACCESS_DENIED</b-tag>
											<b-tag v-else-if="net.status === 'REQUESTING_CONFIGURATION'" type="is-info">REQUESTING_CONFIGURATION</b-tag>
											<b-tag v-else type="is-danger">{{ net.status }}</b-tag>
										</div>
										<b-button icon-left="trash-outline" icon-pack="casa" rounded size="is-small" type="is-danger is-light"
											@click="confirmLeaveZtNetwork(net.id)">
											{{ $t('Leave') }}
										</b-button>
									</div>

									<div class="is-size-7 mt-2">
										<div class="is-flex is-align-items-center mb-1">
											<span class="has-text-grey mr-2">ID:</span>
											<code class="zt-mono mr-2">{{ net.id }}</code>
											<b-button icon-left="copy-outline" icon-pack="casa" rounded size="is-small" type="is-ghost"
												@click="copyText(net.id)" />
										</div>
										<div v-if="net.assigned_addresses && net.assigned_addresses.length > 0" class="has-text-grey">
											IP: <code class="zt-mono">{{ net.assigned_addresses.join(', ') }}</code>
										</div>
									</div>

									<p v-if="net.status === 'ACCESS_DENIED'" class="is-size-7 has-text-warning-dark mt-2">
										{{ $t('Authorize this Node ID in ZeroTier Central to get an IP.') }}
									</p>
									<p v-else-if="net.status === 'REQUESTING_CONFIGURATION'" class="is-size-7 has-text-grey mt-2">
										{{ $t('Waiting for network configuration...') }}
									</p>

									<div v-if="net.status === 'OK' && net.ipv4_addresses && net.ipv4_addresses.length > 0" class="mt-3">
										<div class="is-size-7 has-text-grey mb-1">{{ $t('Quick Access') }}:</div>
										<div class="is-flex is-flex-wrap-wrap" style="gap: 8px;">
											<div v-for="url in getZtQuickLinks(net.ipv4_addresses[0])" :key="url"
												class="is-flex is-align-items-center zt-link-pill">
												<a :href="url" class="is-size-7 mr-2" rel="noopener" target="_blank">{{ url }}</a>
												<b-button icon-left="copy-outline" icon-pack="casa" rounded size="is-small" type="is-ghost"
													@click="copyText(url)" />
											</div>
										</div>
									</div>
								</div>
							</template>
						</template>
					</div>
				</b-tab-item>

				<!-- Tab 4: Routes -->
				<b-tab-item :label="$t('Routes')">
					<div class="pt-2">
						<div class="is-flex is-align-items-center is-justify-content-space-between mb-3">
							<b-button icon-left="restart-outline" icon-pack="casa" rounded size="is-small"
								:loading="isLoadingRoutes" @click="loadRoutes">
								{{ $t('Refresh') }}
							</b-button>
							<b-button v-if="!showRouteForm && interfaces.length > 0" rounded size="is-small" type="is-primary"
								@click="openAddRoute">
								{{ $t('Add Route') }}
							</b-button>
						</div>

						<!-- Add / Edit Route Form -->
						<div v-if="showRouteForm" class="feature-item p-4 mb-4">
							<h4 class="title is-6 mb-3">
								{{ editingRoute ? $t('Edit Route') : $t('Add Route') }}
							</h4>
							<div class="columns is-multiline is-mobile">
								<div class="column is-6">
									<b-field :label="$t('Interface')">
										<b-select v-model="routeForm.interface" expanded size="is-small">
											<option v-for="ifaceName in routeInterfaceOptions" :key="ifaceName" :value="ifaceName">
												{{ ifaceName }}
											</option>
										</b-select>
									</b-field>
								</div>
								<div class="column is-6">
									<b-field :label="$t('Destination (CIDR)')" :message="routeErrors.destination"
										:type="{ 'is-danger': !!routeErrors.destination }">
										<b-input v-model="routeForm.destination" placeholder="10.10.0.0/24" size="is-small"
											@input="routeErrors.destination = ''" />
									</b-field>
								</div>
								<div class="column is-6">
									<b-field :label="$t('Gateway')" :message="routeErrors.gateway"
										:type="{ 'is-danger': !!routeErrors.gateway }">
										<b-input v-model="routeForm.gateway" placeholder="192.168.66.1" size="is-small"
											@input="routeErrors.gateway = ''" />
									</b-field>
								</div>
								<div class="column is-6">
									<b-field :label="$t('Metric')">
										<b-input v-model.number="routeForm.metric" min="0" placeholder="100" size="is-small" type="number" />
									</b-field>
								</div>
							</div>
							<div class="is-flex is-justify-content-flex-end" style="gap: 8px;">
								<b-button rounded size="is-small" @click="cancelRouteForm">
									{{ $t('Cancel') }}
								</b-button>
								<b-button :loading="isSavingRoute" rounded size="is-small" type="is-primary" @click="saveRoute">
									{{ $t('Save') }}
								</b-button>
							</div>
						</div>

						<!-- Routes List -->
						<div v-if="routes.length === 0" class="has-text-centered py-4 has-text-grey is-size-7">
							{{ $t('No routes found') }}
						</div>

						<div v-for="(r, idx) in routes" :key="`${r.interface}-${r.destination}-${r.gateway}-${r.metric}-${idx}`"
							class="feature-item p-3 mb-2">
							<div class="is-flex is-align-items-center is-justify-content-space-between">
								<div>
									<div class="is-flex is-align-items-center is-flex-wrap-wrap" style="gap: 6px;">
										<code class="zt-mono">{{ r.destination }}</code>
										<b-tag size="is-small" type="is-info is-light">{{ r.interface }}</b-tag>
										<b-tag v-if="r.managed" size="is-small" type="is-success is-light">{{ $t('Static') }}</b-tag>
										<b-tag v-else size="is-small" type="is-light">{{ r.protocol || 'system' }}</b-tag>
									</div>
									<div class="is-size-7 has-text-grey mt-1">
										<span v-if="r.gateway">{{ $t('Gateway') }}: <code class="zt-mono">{{ r.gateway }}</code></span>
										<span v-else>{{ $t('Direct') }}</span>
										<span v-if="r.metric" class="ml-3">{{ $t('Metric') }}: {{ r.metric }}</span>
									</div>
								</div>
								<div v-if="r.editable" class="is-flex is-align-items-center" style="gap: 6px;">
									<b-button rounded size="is-small" type="is-light" @click="openEditRoute(r)">
										{{ $t('Edit') }}
									</b-button>
									<b-button icon-left="trash-outline" icon-pack="casa" rounded size="is-small" type="is-danger is-light"
										@click="confirmDeleteRoute(r)" />
								</div>
							</div>
						</div>
					</div>
				</b-tab-item>

				<!-- Tab 5: VLANs -->
				<b-tab-item :label="$t('VLANs')">
					<div class="pt-2">
						<div class="is-flex is-align-items-center is-justify-content-space-between mb-3">
							<b-button icon-left="restart-outline" icon-pack="casa" rounded size="is-small"
								:loading="isLoadingVlans" @click="loadVlans">
								{{ $t('Refresh') }}
							</b-button>
							<b-button v-if="!showVlanForm && interfaces.length > 0" rounded size="is-small" type="is-primary"
								@click="openAddVlan">
								{{ $t('Add VLAN') }}
							</b-button>
						</div>

						<!-- Add / Edit VLAN Form -->
						<div v-if="showVlanForm" class="feature-item p-4 mb-4">
							<h4 class="title is-6 mb-3">
								{{ editingVlan ? $t('Edit VLAN') : $t('Add VLAN') }}
							</h4>
							<div class="columns is-multiline is-mobile">
								<div class="column is-6">
									<b-field :label="$t('Parent Interface')" :message="vlanErrors.parent"
										:type="{ 'is-danger': !!vlanErrors.parent }">
										<b-select v-model="vlanForm.parent" :disabled="!!editingVlan" expanded size="is-small"
											@input="vlanErrors.parent = ''">
											<option v-for="iface in interfaces" :key="iface.interface" :value="iface.interface">
												{{ iface.interface }}
											</option>
										</b-select>
									</b-field>
								</div>
								<div class="column is-6">
									<b-field :label="$t('VLAN ID (1-4094)')" :message="vlanErrors.vlan_id"
										:type="{ 'is-danger': !!vlanErrors.vlan_id }">
										<b-input v-model.number="vlanForm.vlan_id" :disabled="!!editingVlan" max="4094" min="1"
											placeholder="100" size="is-small" type="number" @input="vlanErrors.vlan_id = ''" />
									</b-field>
								</div>
								<div class="column is-6">
									<b-field :label="$t('IPv4 Mode')">
										<b-select v-model="vlanForm.mode" expanded size="is-small">
											<option value="dhcp">{{ $t('DHCP') }}</option>
											<option value="static">{{ $t('Static') }}</option>
											<option value="disabled">{{ $t('No IP (L2)') }}</option>
										</b-select>
									</b-field>
								</div>
								<div class="column is-6 is-flex is-align-items-flex-end">
									<b-field>
										<b-switch v-model="vlanForm.autoconnect" size="is-small">
											{{ $t('Autoconnect') }}
										</b-switch>
									</b-field>
								</div>

								<template v-if="vlanForm.mode === 'static'">
									<div class="column is-6">
										<b-field :label="$t('IPv4 Address')" :message="vlanErrors.ip_address"
											:type="{ 'is-danger': !!vlanErrors.ip_address }">
											<b-input v-model="vlanForm.ip_address" placeholder="192.168.100.2" size="is-small"
												@input="vlanErrors.ip_address = ''" />
										</b-field>
									</div>
									<div class="column is-6">
										<b-field :label="$t('Prefix / Subnet Mask')" :message="vlanErrors.subnet_mask"
											:type="{ 'is-danger': !!vlanErrors.subnet_mask }">
											<b-input v-model="vlanForm.subnet_mask" placeholder="24" size="is-small"
												@input="vlanErrors.subnet_mask = ''" />
										</b-field>
									</div>
									<div class="column is-6">
										<b-field :label="$t('Gateway')" :message="vlanErrors.gateway"
											:type="{ 'is-danger': !!vlanErrors.gateway }">
											<b-input v-model="vlanForm.gateway" placeholder="192.168.100.1" size="is-small"
												@input="vlanErrors.gateway = ''" />
										</b-field>
									</div>
									<div class="column is-6">
										<b-field :label="$t('DNS')">
											<b-input v-model="vlanForm.dns" placeholder="1.1.1.1, 8.8.8.8" size="is-small" />
										</b-field>
									</div>
								</template>
							</div>
							<div class="is-flex is-justify-content-flex-end" style="gap: 8px;">
								<b-button rounded size="is-small" @click="cancelVlanForm">
									{{ $t('Cancel') }}
								</b-button>
								<b-button :loading="isSavingVlan" rounded size="is-small" type="is-primary" @click="saveVlan">
									{{ $t('Save') }}
								</b-button>
							</div>
						</div>

						<!-- VLANs List -->
						<div v-if="vlans.length === 0" class="has-text-centered py-4 has-text-grey is-size-7">
							{{ $t('No VLANs configured') }}
						</div>

						<div v-for="v in vlans" :key="v.name" class="feature-item p-3 mb-2">
							<div class="is-flex is-align-items-center is-justify-content-space-between">
								<div>
									<div class="is-flex is-align-items-center is-flex-wrap-wrap" style="gap: 6px;">
										<code class="zt-mono">{{ v.name }}</code>
										<b-tag size="is-small" type="is-info is-light">{{ v.parent }} · ID {{ v.vlan_id }}</b-tag>
										<b-tag size="is-small" :type="v.state === 'up' ? 'is-success is-light' : 'is-light'">
											{{ v.state || 'down' }}
										</b-tag>
									</div>
									<div class="is-size-7 has-text-grey mt-1">
										<span v-if="v.mode === 'disabled'">{{ $t('No IP (L2)') }}</span>
										<span v-else-if="v.ip_address">
											{{ v.mode === 'static' ? $t('Static') : $t('DHCP') }}:
											<code class="zt-mono">{{ v.ip_address }}/{{ v.cidr || 24 }}</code>
											<span v-if="v.gateway" class="ml-2">{{ $t('Gateway') }}: <code class="zt-mono">{{ v.gateway }}</code></span>
										</span>
										<span v-else>{{ v.mode === 'static' ? $t('Static') : $t('DHCP') }}</span>
									</div>
								</div>
								<div class="is-flex is-align-items-center" style="gap: 6px;">
									<b-button rounded size="is-small" type="is-light" @click="openEditVlan(v)">
										{{ $t('Edit') }}
									</b-button>
									<b-button icon-left="trash-outline" icon-pack="casa" rounded size="is-small" type="is-danger is-light"
										@click="confirmDeleteVlan(v)" />
								</div>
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
const CIDR_REGEX = /^(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)\.(25[0-5]|2[0-4]\d|[01]?\d\d?)(\/([1-9]|[12]\d|3[0-2]))?$/;
const ZT_NETWORK_REGEX = /^[0-9a-fA-F]{16}$/;

export default {
	name: 'NetworkManagerPanel',
	data() {
		return {
			activeTab: 0,
			isLoading: false,
			isSavingIp: false,
			isTogglingPort53: false,
			isTogglingForward: false,
			isRefreshingZt: false,
			isInstallingZt: false,
			isTogglingZtService: false,
			isJoiningZt: false,
			ztPollTimer: null,
			ztNetworkInput: '',
			ztJoinError: '',
			zt: {
				installed: false,
				running: false,
				online: false,
				node_id: '',
				version: '',
				networks: []
			},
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
			},
			routes: [],
			isLoadingRoutes: false,
			isSavingRoute: false,
			showRouteForm: false,
			editingRoute: null,
			routeForm: {
				interface: '',
				destination: '',
				gateway: '',
				metric: 0
			},
			routeErrors: {
				destination: '',
				gateway: ''
			},
			vlans: [],
			isLoadingVlans: false,
			isSavingVlan: false,
			showVlanForm: false,
			editingVlan: null,
			vlanForm: {
				parent: '',
				vlan_id: '',
				mode: 'static',
				ip_address: '',
				subnet_mask: '24',
				gateway: '',
				dns: '',
				autoconnect: true
			},
			vlanErrors: {
				parent: '',
				vlan_id: '',
				ip_address: '',
				subnet_mask: '',
				gateway: ''
			}
		};
	},
	computed: {
		routeInterfaceOptions() {
			const names = [];
			for (const iface of this.interfaces) {
				if (iface?.interface && !names.includes(iface.interface)) {
					names.push(iface.interface);
				}
			}
			for (const vlan of this.vlans) {
				if (vlan?.name && !names.includes(vlan.name)) {
					names.push(vlan.name);
				}
			}
			return names;
		}
	},
	mounted() {
		this.fetchData();
		this.ztPollTimer = setInterval(() => {
			if (this.activeTab === 2 && !document.hidden) {
				this.loadZeroTierStatus();
			}
		}, 5000);
	},
	beforeDestroy() {
		if (this.ztPollTimer) {
			clearInterval(this.ztPollTimer);
			this.ztPollTimer = null;
		}
	},
	methods: {
		async fetchData() {
			this.isLoading = true;
			try {
				await Promise.all([
					this.loadNetworkConfig(),
					this.loadNetworkFeatures(),
					this.loadZeroTierStatus(),
					this.loadRoutes(),
					this.loadVlans()
				]);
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
		},

		async loadZeroTierStatus() {
			try {
				const res = await this.$api.sys.getZeroTierStatus();
				if (res.data.success === 200 && res.data.data) {
					this.zt = {
						...res.data.data,
						networks: Array.isArray(res.data.data.networks) ? res.data.data.networks : []
					};
				}
			} catch (err) {
				console.error('Failed to load ZeroTier status:', err);
			}
		},

		async refreshZeroTier() {
			this.isRefreshingZt = true;
			try {
				await this.loadZeroTierStatus();
			} finally {
				this.isRefreshingZt = false;
			}
		},

		async installZeroTier() {
			this.isInstallingZt = true;
			try {
				const res = await this.$api.sys.installZeroTier();
				if (res.data.success === 200 && res.data.data) {
					this.zt = {
						...res.data.data,
						networks: Array.isArray(res.data.data.networks) ? res.data.data.networks : []
					};
					this.$buefy.toast.open({
						message: this.$t('ZeroTier installed'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to install ZeroTier'),
						type: 'is-danger'
					});
				}
				await this.loadZeroTierStatus();
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to install ZeroTier'),
					type: 'is-danger'
				});
			} finally {
				this.isInstallingZt = false;
			}
		},

		async toggleZtService(val) {
			this.isTogglingZtService = true;
			try {
				const res = await this.$api.sys.setZeroTierService({ running: val });
				if (res.data.success === 200 && res.data.data) {
					this.zt = {
						...res.data.data,
						networks: Array.isArray(res.data.data.networks) ? res.data.data.networks : []
					};
					this.$buefy.toast.open({
						message: this.$t('ZeroTier service updated'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to update ZeroTier service'),
						type: 'is-danger'
					});
					await this.loadZeroTierStatus();
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to update ZeroTier service'),
					type: 'is-danger'
				});
				await this.loadZeroTierStatus();
			} finally {
				this.isTogglingZtService = false;
			}
		},

		async joinZtNetwork() {
			const id = (this.ztNetworkInput || '').trim();
			if (!ZT_NETWORK_REGEX.test(id)) {
				this.ztJoinError = this.$t('Invalid Network ID (16 hex characters required)');
				return;
			}
			this.isJoiningZt = true;
			this.ztJoinError = '';
			try {
				const res = await this.$api.sys.joinZeroTierNetwork({ network_id: id });
				if (res.data.success === 200 && res.data.data) {
					this.zt = {
						...res.data.data,
						networks: Array.isArray(res.data.data.networks) ? res.data.data.networks : []
					};
					this.ztNetworkInput = '';
					this.$buefy.toast.open({
						message: this.$t('Network joined'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to join network'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to join network'),
					type: 'is-danger'
				});
			} finally {
				this.isJoiningZt = false;
			}
		},

		confirmLeaveZtNetwork(networkId) {
			this.$buefy.dialog.confirm({
				title: this.$t('Leave Network'),
				message: this.$t('Leave ZeroTier network {id}?', { id: networkId }),
				type: 'is-danger',
				confirmText: this.$t('Leave'),
				cancelText: this.$t('Cancel'),
				onConfirm: () => this.leaveZtNetwork(networkId)
			});
		},

		async leaveZtNetwork(networkId) {
			try {
				const res = await this.$api.sys.leaveZeroTierNetwork(networkId);
				if (res.data.success === 200 && res.data.data) {
					this.zt = {
						...res.data.data,
						networks: Array.isArray(res.data.data.networks) ? res.data.data.networks : []
					};
					this.$buefy.toast.open({
						message: this.$t('Left network'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to leave network'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to leave network'),
					type: 'is-danger'
				});
			}
		},

		getZtQuickLinks(ip) {
			const port = window.location.port;
			const portSuffix = port ? `:${port}` : '';
			const links = [`http://${ip}${portSuffix}`];
			if (port !== '8080') {
				links.push(`http://${ip}:8080`);
			}
			return links;
		},

		async copyText(text) {
			try {
				if (navigator.clipboard && window.isSecureContext) {
					await navigator.clipboard.writeText(text);
				} else {
					const textarea = document.createElement('textarea');
					textarea.value = text;
					textarea.style.position = 'fixed';
					textarea.style.opacity = '0';
					this.$el.appendChild(textarea);
					textarea.focus();
					textarea.select();
					document.execCommand('copy');
					this.$el.removeChild(textarea);
				}
				this.$buefy.toast.open({
					message: this.$t('Copied to clipboard'),
					type: 'is-success'
				});
			} catch (err) {
				console.error('Copy failed:', err);
			}
		},

		async loadRoutes() {
			this.isLoadingRoutes = true;
			try {
				const res = await this.$api.sys.getRoutes();
				if (res.data.success === 200 && Array.isArray(res.data.data)) {
					this.routes = res.data.data;
				}
			} catch (err) {
				console.error('Failed to load routes:', err);
			} finally {
				this.isLoadingRoutes = false;
			}
		},

		openAddRoute() {
			this.editingRoute = null;
			this.routeErrors = { destination: '', gateway: '' };
			this.routeForm = {
				interface: this.interfaces[0]?.interface || '',
				destination: '',
				gateway: '',
				metric: 100
			};
			this.showRouteForm = true;
		},

		openEditRoute(route) {
			this.editingRoute = {
				interface: route.interface,
				destination: route.destination,
				gateway: route.gateway || '',
				metric: route.metric || 0
			};
			this.routeErrors = { destination: '', gateway: '' };
			this.routeForm = { ...this.editingRoute };
			this.showRouteForm = true;
		},

		cancelRouteForm() {
			this.showRouteForm = false;
			this.editingRoute = null;
			this.routeErrors = { destination: '', gateway: '' };
		},

		validateRouteForm() {
			this.routeErrors = { destination: '', gateway: '' };
			let valid = true;
			const dest = (this.routeForm.destination || '').trim();
			if (!dest || dest === '0.0.0.0/0' || !CIDR_REGEX.test(dest)) {
				this.routeErrors.destination = this.$t('Invalid IPv4 CIDR (e.g. 10.10.0.0/24)');
				valid = false;
			}
			const gw = (this.routeForm.gateway || '').trim();
			if (gw && !IP_REGEX.test(gw)) {
				this.routeErrors.gateway = this.$t('Invalid IPv4 address');
				valid = false;
			}
			return valid;
		},

		async saveRoute() {
			if (!this.validateRouteForm()) return;
			this.isSavingRoute = true;
			const payload = {
				interface: this.routeForm.interface,
				destination: this.routeForm.destination.trim(),
				gateway: (this.routeForm.gateway || '').trim(),
				metric: Number(this.routeForm.metric) || 0
			};
			try {
				const res = this.editingRoute
					? await this.$api.sys.updateRoute({ old: this.editingRoute, new: payload })
					: await this.$api.sys.addRoute(payload);
				if (res.data.success === 200) {
					if (Array.isArray(res.data.data)) {
						this.routes = res.data.data;
					} else {
						await this.loadRoutes();
					}
					this.cancelRouteForm();
					this.$buefy.toast.open({
						message: this.$t('Route saved'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to save route'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to save route'),
					type: 'is-danger'
				});
			} finally {
				this.isSavingRoute = false;
			}
		},

		confirmDeleteRoute(route) {
			this.$buefy.dialog.confirm({
				title: this.$t('Delete Route'),
				message: this.$t('Delete route {dest} on {iface}?', { dest: route.destination, iface: route.interface }),
				type: 'is-danger',
				confirmText: this.$t('Delete'),
				cancelText: this.$t('Cancel'),
				onConfirm: () => this.deleteRoute(route)
			});
		},

		async deleteRoute(route) {
			try {
				const res = await this.$api.sys.deleteRoute({
					interface: route.interface,
					destination: route.destination,
					gateway: route.gateway || '',
					metric: route.metric || 0
				});
				if (res.data.success === 200) {
					if (Array.isArray(res.data.data)) {
						this.routes = res.data.data;
					} else {
						await this.loadRoutes();
					}
					this.$buefy.toast.open({
						message: this.$t('Route deleted'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to delete route'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to delete route'),
					type: 'is-danger'
				});
			}
		},

		async loadVlans() {
			this.isLoadingVlans = true;
			try {
				const res = await this.$api.sys.getVlans();
				if (res.data.success === 200 && Array.isArray(res.data.data)) {
					this.vlans = res.data.data;
				}
			} catch (err) {
				console.error('Failed to load VLANs:', err);
			} finally {
				this.isLoadingVlans = false;
			}
		},

		openAddVlan() {
			this.editingVlan = null;
			this.vlanErrors = { parent: '', vlan_id: '', ip_address: '', subnet_mask: '', gateway: '' };
			this.vlanForm = {
				parent: this.interfaces[0]?.interface || '',
				vlan_id: '',
				mode: 'static',
				ip_address: '',
				subnet_mask: '24',
				gateway: '',
				dns: '',
				autoconnect: true
			};
			this.showVlanForm = true;
		},

		openEditVlan(vlan) {
			this.editingVlan = vlan.name;
			this.vlanErrors = { parent: '', vlan_id: '', ip_address: '', subnet_mask: '', gateway: '' };
			this.vlanForm = {
				parent: vlan.parent,
				vlan_id: vlan.vlan_id,
				mode: vlan.mode || 'dhcp',
				ip_address: vlan.ip_address || '',
				subnet_mask: vlan.cidr ? String(vlan.cidr) : (vlan.subnet_mask || '24'),
				gateway: vlan.gateway || '',
				dns: vlan.dns || '',
				autoconnect: vlan.autoconnect !== false
			};
			this.showVlanForm = true;
		},

		cancelVlanForm() {
			this.showVlanForm = false;
			this.editingVlan = null;
			this.vlanErrors = { parent: '', vlan_id: '', ip_address: '', subnet_mask: '', gateway: '' };
		},

		validateVlanForm() {
			this.vlanErrors = { parent: '', vlan_id: '', ip_address: '', subnet_mask: '', gateway: '' };
			let valid = true;

			if (!this.editingVlan) {
				if (!this.vlanForm.parent) {
					this.vlanErrors.parent = this.$t('Parent interface is required');
					valid = false;
				}
				const vid = Number(this.vlanForm.vlan_id);
				if (!Number.isInteger(vid) || vid < 1 || vid > 4094) {
					this.vlanErrors.vlan_id = this.$t('VLAN ID must be between 1 and 4094');
					valid = false;
				}
			}

			if (this.vlanForm.mode === 'static') {
				const ip = (this.vlanForm.ip_address || '').trim();
				if (!ip || !IP_REGEX.test(ip)) {
					this.vlanErrors.ip_address = this.$t('Invalid IPv4 address');
					valid = false;
				}
				const mask = (this.vlanForm.subnet_mask || '').trim();
				const prefixNum = Number(mask.replace(/^\//, ''));
				const isValidCidr = Number.isInteger(prefixNum) && prefixNum >= 1 && prefixNum <= 32;
				const isValidMask = IP_REGEX.test(mask);
				if (!mask || (!isValidCidr && !isValidMask)) {
					this.vlanErrors.subnet_mask = this.$t('Invalid prefix (1-32) or subnet mask');
					valid = false;
				}
				const gw = (this.vlanForm.gateway || '').trim();
				if (gw && !IP_REGEX.test(gw)) {
					this.vlanErrors.gateway = this.$t('Invalid IPv4 address');
					valid = false;
				}
			}

			return valid;
		},

		async saveVlan() {
			if (!this.validateVlanForm()) return;
			this.isSavingVlan = true;
			const common = {
				mode: this.vlanForm.mode,
				ip_address: this.vlanForm.mode === 'static' ? (this.vlanForm.ip_address || '').trim() : '',
				subnet_mask: this.vlanForm.mode === 'static' ? (this.vlanForm.subnet_mask || '').trim() : '',
				gateway: this.vlanForm.mode === 'static' ? (this.vlanForm.gateway || '').trim() : '',
				dns: this.vlanForm.mode === 'static' ? (this.vlanForm.dns || '').trim() : '',
				autoconnect: Boolean(this.vlanForm.autoconnect)
			};

			try {
				const res = this.editingVlan
					? await this.$api.sys.updateVlan(this.editingVlan, common)
					: await this.$api.sys.createVlan({
						parent: this.vlanForm.parent,
						vlan_id: Number(this.vlanForm.vlan_id),
						...common
					});
				if (res.data.success === 200) {
					if (Array.isArray(res.data.data)) {
						this.vlans = res.data.data;
					} else {
						await this.loadVlans();
					}
					this.cancelVlanForm();
					this.$buefy.toast.open({
						message: this.$t('VLAN saved'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to save VLAN'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to save VLAN'),
					type: 'is-danger'
				});
			} finally {
				this.isSavingVlan = false;
			}
		},

		confirmDeleteVlan(vlan) {
			this.$buefy.dialog.confirm({
				title: this.$t('Delete VLAN'),
				message: this.$t('Delete VLAN {name}? If your current session uses this VLAN, connectivity may be lost.', { name: vlan.name }),
				type: 'is-danger',
				confirmText: this.$t('Delete'),
				cancelText: this.$t('Cancel'),
				onConfirm: () => this.deleteVlan(vlan.name)
			});
		},

		async deleteVlan(name) {
			try {
				const res = await this.$api.sys.deleteVlan(name);
				if (res.data.success === 200) {
					if (Array.isArray(res.data.data)) {
						this.vlans = res.data.data;
					} else {
						await this.loadVlans();
					}
					this.$buefy.toast.open({
						message: this.$t('VLAN deleted'),
						type: 'is-success'
					});
				} else {
					this.$buefy.toast.open({
						message: res.data.message || this.$t('Failed to delete VLAN'),
						type: 'is-danger'
					});
				}
			} catch (err) {
				this.$buefy.toast.open({
					message: err.response?.data?.message || this.$t('Failed to delete VLAN'),
					type: 'is-danger'
				});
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

	.zt-mono {
		font-family: monospace;
		background: rgba(120, 120, 120, 0.14);
		padding: 2px 6px;
		border-radius: 4px;
	}

	.zt-link-pill {
		background: rgba(120, 120, 120, 0.12);
		padding: 2px 8px;
		border-radius: 6px;
	}
}
</style>

