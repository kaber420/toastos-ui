<template>
	<div class="modal-card security-panel-card">
		<header class="modal-card-head">
			<div class="is-flex-grow-1 is-flex is-align-items-center">
				<h3 class="title is-header mb-0">Security</h3>
			</div>
			<b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
		</header>

		<section class="modal-card-body">
			<b-tabs v-model="activeTab" :animated="false" @input="onTabChange">
				<!-- Tab 1: Puertos -->
				<b-tab-item label="Puertos">
					<open-ports-panel embedded />
				</b-tab-item>

				<!-- Tab 2: SSH -->
				<b-tab-item label="SSH">
					<ssh-panel embedded />
				</b-tab-item>

				<!-- Tab 3: Bloqueos (faillock) -->
				<b-tab-item label="Bloqueos">
					<div class="pt-2 is-relative">
						<div class="is-flex is-align-items-center is-justify-content-space-between mb-3">
							<div class="is-size-7 has-text-grey">
								<template v-if="faillock.available">
									deny={{ faillock.deny_threshold }} · unlock={{ faillock.unlock_time_sec }}s
								</template>
								<template v-else>
									faillock unavailable
								</template>
							</div>
							<b-button :loading="isLoadingFaillock" rounded size="is-small" @click="loadFaillockAndEvents">
								{{ $t('Refresh') }}
							</b-button>
						</div>

						<p class="has-text-weight-semibold is-size-6 mb-2">Users</p>
						<div v-if="!isLoadingFaillock && faillock.entries.length === 0" class="has-text-centered has-text-grey is-size-7 py-3 mb-3">
							No failed attempts recorded.
						</div>
						<div v-else class="table-container mb-4">
							<table class="table is-fullwidth is-narrow is-hoverable is-size-7">
								<thead>
									<tr>
										<th>User</th>
										<th>Attempts</th>
										<th>State</th>
										<th>Last Failure</th>
										<th>Source</th>
										<th></th>
									</tr>
								</thead>
								<tbody>
									<tr v-for="entry in faillock.entries" :key="entry.username">
										<td class="has-text-weight-semibold">{{ entry.username }}</td>
										<td>{{ entry.attempts }}</td>
										<td>
											<b-tag :type="entry.locked ? 'is-danger' : 'is-warning is-light'" size="is-small">
												{{ entry.locked ? 'Locked' : 'Active' }}
											</b-tag>
										</td>
										<td class="is-family-monospace">{{ entry.last_failure || '-' }}</td>
										<td class="is-family-monospace">{{ entry.source || '-' }}</td>
										<td class="has-text-right">
											<b-button
												:loading="resettingUser === entry.username"
												rounded
												size="is-small"
												type="is-primary is-light"
												@click="unlockUser(entry.username)"
											>
												Unlock
											</b-button>
										</td>
									</tr>
								</tbody>
							</table>
						</div>

						<p class="has-text-weight-semibold is-size-6 mb-2">Recent Auth Failures</p>
						<div v-if="!isLoadingFaillock && authEvents.length === 0" class="has-text-centered has-text-grey is-size-7 py-3">
							No recent auth failure events.
						</div>
						<div v-else class="table-container mb-0">
							<table class="table is-fullwidth is-narrow is-hoverable is-size-7">
								<thead>
									<tr>
										<th>Time</th>
										<th>Service</th>
										<th>User</th>
										<th>Source IP</th>
										<th>Message</th>
									</tr>
								</thead>
								<tbody>
									<tr v-for="(evt, idx) in authEvents" :key="`${evt.timestamp}-${idx}`">
										<td class="is-family-monospace is-nowrap">{{ evt.timestamp }}</td>
										<td>{{ evt.service }}</td>
										<td class="has-text-weight-semibold">{{ evt.user || '-' }}</td>
										<td class="is-family-monospace">{{ evt.source_ip || '-' }}</td>
										<td class="event-msg">{{ evt.message }}</td>
									</tr>
								</tbody>
							</table>
						</div>

						<b-loading v-model="isLoadingFaillock" :is-full-page="false" />
					</div>
				</b-tab-item>

				<!-- Tab 4: Firewall (nftables) -->
				<b-tab-item label="Firewall">
					<div class="pt-2 is-relative">
						<div v-if="firewall.pending_confirm" class="notification is-warning is-light py-3 px-4 mb-4">
							<div class="is-flex is-align-items-center is-justify-content-space-between is-flex-wrap-wrap" style="gap: 0.5rem;">
								<div class="is-size-7">
									<strong>Confirmation pending.</strong>
									Auto-rollback in <strong>{{ rollbackCountdown }}s</strong>.
								</div>
								<div class="buttons are-small mb-0">
									<b-button :loading="isSavingFirewall" rounded type="is-success" @click="confirmFirewall">
										Confirm
									</b-button>
									<b-button :loading="isSavingFirewall" rounded type="is-danger is-light" @click="rollbackFirewall">
										Rollback
									</b-button>
								</div>
							</div>
						</div>

						<div v-if="firewall.last_error" class="notification is-danger is-light is-size-7 py-2 px-3 mb-3">
							{{ firewall.last_error }}
						</div>

						<div v-if="!firewall.available" class="notification is-warning is-light is-size-7 py-2 px-3 mb-3">
							nftables (nft) unavailable.
						</div>

						<div class="field is-flex is-align-items-center is-justify-content-space-between mb-4">
							<div>
								<p class="has-text-weight-semibold is-size-6">Management Firewall (input)</p>
								<p class="has-text-grey is-size-7 is-family-monospace">{{ firewall.table_name }}</p>
							</div>
							<b-switch v-model="fwForm.enabled" :disabled="isSavingFirewall || !firewall.available" type="is-primary" />
						</div>

						<div class="mb-4">
							<p class="has-text-weight-semibold is-size-7 mb-2">Protected Services</p>
							<div class="is-flex is-flex-wrap-wrap" style="gap: 1rem;">
								<b-checkbox v-model="fwForm.protect_panel" size="is-small">
									Panel ({{ fwForm.panel_port }})
								</b-checkbox>
								<b-checkbox v-model="fwForm.protect_ssh" size="is-small">
									SSH ({{ fwForm.ssh_port }})
								</b-checkbox>
								<b-checkbox v-model="fwForm.protect_samba" size="is-small">
									Samba (137-139, 445)
								</b-checkbox>
							</div>
						</div>

						<div class="mb-4">
							<p class="has-text-weight-semibold is-size-7 mb-2">Trusted Interfaces</p>
							<p class="has-text-grey is-size-7 mb-2">Loopback (lo) is always allowed.</p>
							<div class="iface-list p-2 mb-2">
								<div class="iface-row is-flex is-align-items-center is-justify-content-space-between py-1 px-2">
									<b-checkbox v-model="fwForm.trusted_interfaces" native-value="zt*" size="is-small">
										<span class="is-family-monospace has-text-weight-semibold">zt*</span>
										<b-tag class="ml-2" size="is-small" type="is-info is-light">zerotier</b-tag>
									</b-checkbox>
									<span class="is-size-7 has-text-grey">ZeroTier wildcard</span>
								</div>
								<div
									v-for="iface in firewall.available_interfaces"
									:key="iface.name"
									class="iface-row is-flex is-align-items-center is-justify-content-space-between py-1 px-2"
								>
									<b-checkbox v-model="fwForm.trusted_interfaces" :native-value="iface.name" size="is-small">
										<span class="is-family-monospace has-text-weight-semibold">{{ iface.name }}</span>
										<b-tag class="ml-2" size="is-small" type="is-light">{{ iface.type }}</b-tag>
									</b-checkbox>
									<span class="is-size-7 is-family-monospace has-text-grey">
										{{ (iface.addresses || []).join(', ') || iface.state }}
									</span>
								</div>
							</div>
							<p v-if="fwForm.enabled && fwForm.trusted_interfaces.length === 0" class="help is-danger">
								Select at least one trusted interface.
							</p>
						</div>

						<div class="is-flex is-justify-content-space-between is-align-items-center">
							<b-button :loading="isLoadingFirewall" rounded size="is-small" @click="loadFirewall">
								{{ $t('Refresh') }}
							</b-button>
							<b-button
								:disabled="!firewall.available || (fwForm.enabled && fwForm.trusted_interfaces.length === 0)"
								:loading="isSavingFirewall"
								rounded
								type="is-primary"
								@click="applyFirewall"
							>
								{{ $t('Apply') }}
							</b-button>
						</div>

						<b-loading v-model="isLoadingFirewall" :is-full-page="false" />
					</div>
				</b-tab-item>
			</b-tabs>
		</section>
	</div>
</template>

<script>
import OpenPortsPanel from './OpenPortsPanel.vue'
import SshPanel from '../SSH/SshPanel.vue'

export default {
	name: 'SecurityPanel',
	components: {
		OpenPortsPanel,
		SshPanel,
	},
	props: {
		initialTab: {
			type: Number,
			default: 0,
		},
	},
	data() {
		return {
			activeTab: this.initialTab,
			isLoadingFaillock: false,
			faillockLoaded: false,
			resettingUser: '',
			faillock: {
				available: true,
				deny_threshold: 5,
				unlock_time_sec: 600,
				entries: [],
			},
			authEvents: [],
			isLoadingFirewall: false,
			isSavingFirewall: false,
			firewallLoaded: false,
			firewall: {
				available: false,
				enabled: false,
				applied: false,
				table_name: 'inet toastos_mgmt',
				trusted_interfaces: [],
				available_interfaces: [],
				protect_panel: true,
				protect_ssh: true,
				protect_samba: true,
				panel_port: 80,
				ssh_port: 22,
				pending_confirm: false,
				rollback_deadline: '',
				rollback_remaining_sec: 0,
				last_error: '',
			},
			fwForm: {
				enabled: false,
				trusted_interfaces: [],
				protect_panel: true,
				protect_ssh: true,
				protect_samba: true,
				panel_port: 80,
				ssh_port: 22,
				rollback_seconds: 45,
			},
			rollbackCountdown: 0,
			rollbackTimer: null,
		}
	},
	mounted() {
		if (this.activeTab === 2) {
			this.loadFaillockAndEvents()
		} else if (this.activeTab === 3) {
			this.loadFirewall()
		}
	},
	beforeDestroy() {
		this.stopRollbackTimer()
	},
	methods: {
		extractErr(err) {
			return err?.response?.data?.message || err?.message || 'Error'
		},
		onTabChange(idx) {
			if (idx === 2 && !this.faillockLoaded) {
				this.loadFaillockAndEvents()
			} else if (idx === 3 && !this.firewallLoaded) {
				this.loadFirewall()
			}
		},
		async loadFaillockAndEvents() {
			this.isLoadingFaillock = true
			try {
				const [flRes, evRes] = await Promise.all([
					this.$api.security.getFaillock(),
					this.$api.security.getAuthEvents(50),
				])
				const fl = flRes?.data?.data || {}
				this.faillock = {
					available: Boolean(fl.available),
					deny_threshold: fl.deny_threshold || 5,
					unlock_time_sec: fl.unlock_time_sec || 600,
					entries: Array.isArray(fl.entries) ? fl.entries : [],
				}
				this.authEvents = Array.isArray(evRes?.data?.data) ? evRes.data.data : []
				this.faillockLoaded = true
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' })
			} finally {
				this.isLoadingFaillock = false
			}
		},
		async unlockUser(username) {
			this.resettingUser = username
			try {
				const res = await this.$api.security.resetFaillock(username)
				const fl = res?.data?.data || {}
				this.faillock = {
					available: Boolean(fl.available),
					deny_threshold: fl.deny_threshold || 5,
					unlock_time_sec: fl.unlock_time_sec || 600,
					entries: Array.isArray(fl.entries) ? fl.entries : [],
				}
				this.$buefy.toast.open({ message: `Unlocked ${username}`, type: 'is-success' })
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' })
			} finally {
				this.resettingUser = ''
			}
		},
		syncFirewallState(data) {
			this.firewall = {
				available: Boolean(data.available),
				enabled: Boolean(data.enabled),
				applied: Boolean(data.applied),
				table_name: data.table_name || 'inet toastos_mgmt',
				trusted_interfaces: Array.isArray(data.trusted_interfaces) ? data.trusted_interfaces : [],
				available_interfaces: Array.isArray(data.available_interfaces) ? data.available_interfaces : [],
				protect_panel: Boolean(data.protect_panel),
				protect_ssh: Boolean(data.protect_ssh),
				protect_samba: Boolean(data.protect_samba),
				panel_port: data.panel_port || 80,
				ssh_port: data.ssh_port || 22,
				pending_confirm: Boolean(data.pending_confirm),
				rollback_deadline: data.rollback_deadline || '',
				rollback_remaining_sec: data.rollback_remaining_sec || 0,
				last_error: data.last_error || '',
			}
			this.fwForm = {
				enabled: this.firewall.enabled,
				trusted_interfaces: [...this.firewall.trusted_interfaces],
				protect_panel: this.firewall.protect_panel,
				protect_ssh: this.firewall.protect_ssh,
				protect_samba: this.firewall.protect_samba,
				panel_port: this.firewall.panel_port,
				ssh_port: this.firewall.ssh_port,
				rollback_seconds: 45,
			}
			if (this.firewall.pending_confirm) {
				this.startRollbackTimer(this.firewall.rollback_remaining_sec || 45)
			} else {
				this.stopRollbackTimer()
			}
		},
		startRollbackTimer(seconds) {
			this.stopRollbackTimer()
			this.rollbackCountdown = Math.max(0, Number(seconds) || 0)
			this.rollbackTimer = setInterval(() => {
				if (this.rollbackCountdown > 0) {
					this.rollbackCountdown -= 1
				} else {
					this.stopRollbackTimer()
					this.loadFirewall()
				}
			}, 1000)
		},
		stopRollbackTimer() {
			if (this.rollbackTimer) {
				clearInterval(this.rollbackTimer)
				this.rollbackTimer = null
			}
			this.rollbackCountdown = 0
		},
		async loadFirewall() {
			this.isLoadingFirewall = true
			try {
				const res = await this.$api.security.getFirewall()
				this.syncFirewallState(res?.data?.data || {})
				this.firewallLoaded = true
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' })
			} finally {
				this.isLoadingFirewall = false
			}
		},
		async applyFirewall() {
			this.isSavingFirewall = true
			try {
				const res = await this.$api.security.updateFirewall({ ...this.fwForm })
				this.syncFirewallState(res?.data?.data || {})
				this.$buefy.toast.open({ message: 'Applied — confirm to keep', type: 'is-warning' })
			} catch (err) {
				if (err?.response?.data?.data) {
					this.syncFirewallState(err.response.data.data)
				}
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' })
			} finally {
				this.isSavingFirewall = false
			}
		},
		async confirmFirewall() {
			this.isSavingFirewall = true
			try {
				const res = await this.$api.security.confirmFirewall()
				this.syncFirewallState(res?.data?.data || {})
				this.$buefy.toast.open({ message: 'Firewall confirmed', type: 'is-success' })
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' })
			} finally {
				this.isSavingFirewall = false
			}
		},
		async rollbackFirewall() {
			this.isSavingFirewall = true
			try {
				const res = await this.$api.security.rollbackFirewall()
				this.syncFirewallState(res?.data?.data || {})
				this.$buefy.toast.open({ message: 'Firewall reverted', type: 'is-info' })
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' })
			} finally {
				this.isSavingFirewall = false
			}
		},
	},
}
</script>

<style lang="scss" scoped>
.security-panel-card {
	width: 100%;
	max-width: 820px;
}

.iface-list {
	border: 1px solid rgba(0, 0, 0, 0.08);
	border-radius: 6px;
	max-height: 220px;
	overflow-y: auto;
}

.iface-row {
	border-bottom: 1px solid rgba(0, 0, 0, 0.05);
	&:last-child {
		border-bottom: none;
	}
}

.event-msg {
	max-width: 300px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.is-nowrap {
	white-space: nowrap;
}
</style>
