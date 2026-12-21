<template>
	<div :class="embedded ? 'ssh-embedded is-relative' : 'modal-card ssh-panel-card'">
		<header v-if="!embedded" class="modal-card-head">
			<div class="is-flex-grow-1 is-flex is-align-items-center">
				<h3 class="title is-header mb-0">SSH (sshd)</h3>
				<b-tag :type="status.running ? 'is-success' : 'is-light'" class="ml-3" rounded>
					{{ status.running ? $t('Running') : $t('Stopped') }}
				</b-tag>
			</div>
			<b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
		</header>

		<section :class="embedded ? 'pt-2' : 'modal-card-body'">
			<div v-if="embedded" class="is-flex is-align-items-center is-justify-content-space-between mb-2">
				<span class="is-size-7 has-text-grey">sshd</span>
				<b-tag :type="status.running ? 'is-success' : 'is-light'" rounded size="is-small">
					{{ status.running ? $t('Running') : $t('Stopped') }}
				</b-tag>
			</div>
			<b-tabs v-model="activeTab" :animated="false" @input="onTabChange">
				<!-- Tab 1: Service -->
				<b-tab-item :label="$t('Service')">
					<div class="pt-2">
						<div class="field is-flex is-align-items-center is-justify-content-space-between mb-4">
							<div>
								<p class="has-text-weight-semibold is-size-6">SSH Service ({{ status.unit_name || 'ssh' }})</p>
								<p v-if="status.version" class="has-text-grey is-size-7">{{ status.version }}</p>
							</div>
							<b-switch v-model="form.enabled" :disabled="isSaving" type="is-primary" />
						</div>

						<b-field :label="$t('Port')">
							<b-input v-model.number="form.port" max="65535" min="1" type="number" />
						</b-field>

						<b-field label="PermitRootLogin">
							<b-select v-model="form.permit_root_login" expanded>
								<option value="no">no</option>
								<option value="prohibit-password">prohibit-password</option>
								<option value="yes">yes</option>
							</b-select>
						</b-field>

						<div class="field is-flex is-align-items-center is-justify-content-space-between mb-3">
							<span class="is-size-6">AllowGroups toastssh</span>
							<b-switch v-model="form.restrict_group" size="is-small" type="is-primary" />
						</div>

						<div class="field is-flex is-align-items-center is-justify-content-space-between mb-2">
							<span class="is-size-6">Password Authentication</span>
							<b-switch v-model="form.password_auth" size="is-small" type="is-primary" />
						</div>
						<p v-if="!status.has_authorized_keys && !form.password_auth" class="notification is-warning is-light is-size-7 py-2 px-3 mb-3">
							Add at least one SSH public key before disabling password authentication.
						</p>

						<div class="field is-flex is-align-items-center is-justify-content-space-between mb-4">
							<span class="is-size-6">2FA (TOTP)</span>
							<b-switch v-model="form.two_fa_enabled" size="is-small" type="is-primary" />
						</div>

						<div v-if="status.managed && !status.config_valid" class="notification is-danger is-light is-size-7 py-2 px-3 mb-3">
							sshd -t validation failed.
						</div>

						<div class="is-flex is-justify-content-flex-end">
							<b-button :loading="isSaving" rounded type="is-primary" @click="saveConfig">
								{{ $t('Apply') }}
							</b-button>
						</div>
					</div>
				</b-tab-item>

				<!-- Tab 2: SSH Keys -->
				<b-tab-item label="SSH Keys">
					<div class="pt-2">
						<b-field :label="$t('User')">
							<b-select v-model="selectedUser" expanded @input="loadKeys">
								<option v-for="u in users" :key="u.username" :value="u.username">
									{{ u.username }} ({{ u.key_count }})
								</option>
							</b-select>
						</b-field>

						<div v-if="keys.length === 0" class="has-text-centered has-text-grey is-size-7 py-4">
							No authorized keys.
						</div>

						<div v-for="k in keys" :key="k.fingerprint" class="ssh-row is-flex is-align-items-center is-justify-content-space-between py-2">
							<div class="is-flex-grow-1 mr-3 key-meta">
								<div class="is-flex is-align-items-center">
									<b-tag class="mr-2" size="is-small" type="is-light">{{ k.type }}</b-tag>
									<span class="has-text-weight-semibold is-size-7">{{ k.comment || '(no comment)' }}</span>
								</div>
								<div class="has-text-grey is-size-7 is-family-monospace key-fp">{{ k.fingerprint }}</div>
							</div>
							<b-button rounded size="is-small" type="is-danger" outlined @click="confirmDeleteKey(k)">
								{{ $t('Delete') }}
							</b-button>
						</div>

						<div class="box is-shadowless ssh-form mt-4">
							<b-field label="Public Key">
								<b-input v-model.trim="newKey" placeholder="ssh-ed25519 AAAA... user@host" rows="3" type="textarea" />
							</b-field>
							<div class="is-flex is-justify-content-flex-end">
								<b-button :loading="isSavingKey" rounded size="is-small" type="is-primary" @click="addKey">
									{{ $t('Add') }}
								</b-button>
							</div>
						</div>
					</div>
				</b-tab-item>

				<!-- Tab 3: Sessions -->
				<b-tab-item label="Sessions">
					<div class="pt-2">
						<div class="is-flex is-justify-content-flex-end mb-3">
							<b-button :loading="isLoadingSessions" rounded size="is-small" @click="loadSessions">
								{{ $t('Refresh') }}
							</b-button>
						</div>

						<div v-if="sessions.length === 0" class="has-text-centered has-text-grey is-size-7 py-5">
							No active SSH sessions.
						</div>

						<div v-for="s in sessions" :key="s.pid" class="ssh-row is-flex is-align-items-center is-justify-content-space-between py-2">
							<div>
								<div class="has-text-weight-semibold is-size-6">
									{{ s.user }}
									<span class="has-text-grey is-size-7 ml-2">PID {{ s.pid }}</span>
								</div>
								<div class="has-text-grey is-size-7">
									{{ s.tty }}
									<span v-if="s.remote"> · {{ s.remote }}</span>
									<span v-if="s.started_at"> · {{ s.started_at }}</span>
								</div>
							</div>
							<b-button rounded size="is-small" type="is-danger" outlined @click="confirmTerminateSession(s)">
								{{ $t('Close') }}
							</b-button>
						</div>
					</div>
				</b-tab-item>
			</b-tabs>
		</section>

		<b-loading v-model="isLoading" :is-full-page="false" />
	</div>
</template>

<script>
export default {
	name: 'SshPanel',
	props: {
		embedded: {
			type: Boolean,
			default: false,
		},
	},
	data() {
		return {
			activeTab: 0,
			isLoading: false,
			isSaving: false,
			isSavingKey: false,
			isLoadingSessions: false,
			status: {
				running: false,
				enabled: false,
				unit_name: 'ssh',
				version: '',
				port: 22,
				password_auth: true,
				permit_root_login: 'prohibit-password',
				restrict_group: true,
				two_fa_enabled: false,
				config_valid: true,
				managed: false,
				has_authorized_keys: false,
			},
			form: {
				enabled: false,
				port: 22,
				password_auth: true,
				permit_root_login: 'prohibit-password',
				restrict_group: true,
				two_fa_enabled: false,
			},
			users: [],
			selectedUser: '',
			keys: [],
			newKey: '',
			sessions: [],
		};
	},
	mounted() {
		this.loadAll();
	},
	methods: {
		extractErr(err) {
			return err?.response?.data?.message || err?.message || 'Error';
		},
		async loadAll() {
			this.isLoading = true;
			try {
				const [statusRes, usersRes, sessionsRes] = await Promise.all([
					this.$api.sshd.getStatus(),
					this.$api.sshd.getUsers(),
					this.$api.sshd.getSessions(),
				]);
				const st = statusRes.data.data || {};
				this.status = {
					running: !!st.running,
					enabled: !!st.enabled,
					unit_name: st.unit_name || 'ssh',
					version: st.version || '',
					port: st.port || 22,
					password_auth: st.password_auth !== false,
					permit_root_login: st.permit_root_login || 'prohibit-password',
					restrict_group: st.restrict_group !== false,
					two_fa_enabled: !!st.two_fa_enabled,
					config_valid: st.config_valid !== false,
					managed: !!st.managed,
					has_authorized_keys: !!st.has_authorized_keys,
				};
				this.form = {
					enabled: this.status.running || this.status.enabled,
					port: this.status.port,
					password_auth: this.status.password_auth,
					permit_root_login: this.status.permit_root_login,
					restrict_group: this.status.restrict_group,
					two_fa_enabled: this.status.two_fa_enabled,
				};
				this.users = Array.isArray(usersRes.data.data) ? usersRes.data.data : [];
				if (!this.selectedUser && this.users.length > 0) {
					this.selectedUser = this.users[0].username;
				}
				this.sessions = Array.isArray(sessionsRes.data.data) ? sessionsRes.data.data : [];
				if (this.selectedUser) {
					await this.loadKeys();
				}
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isLoading = false;
			}
		},
		onTabChange(idx) {
			if (idx === 1 && this.selectedUser) {
				this.loadKeys();
			} else if (idx === 2) {
				this.loadSessions();
			}
		},
		async saveConfig() {
			this.isSaving = true;
			try {
				await this.$api.sshd.updateConfig({
					enabled: this.form.enabled,
					port: Number(this.form.port) || 22,
					password_auth: this.form.password_auth,
					permit_root_login: this.form.permit_root_login,
					restrict_group: this.form.restrict_group,
					two_fa_enabled: this.form.two_fa_enabled,
				});
				this.$buefy.toast.open({ message: 'Saved', type: 'is-success' });
				await this.loadAll();
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isSaving = false;
			}
		},
		async loadKeys() {
			if (!this.selectedUser) {
				this.keys = [];
				return;
			}
			try {
				const res = await this.$api.sshd.getKeys(this.selectedUser);
				this.keys = Array.isArray(res.data.data) ? res.data.data : [];
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			}
		},
		async addKey() {
			if (!this.selectedUser || !this.newKey) {
				this.$buefy.toast.open({ message: 'Public key required', type: 'is-warning' });
				return;
			}
			this.isSavingKey = true;
			try {
				const res = await this.$api.sshd.addKey(this.selectedUser, { public_key: this.newKey });
				this.keys = Array.isArray(res.data.data) ? res.data.data : [];
				this.newKey = '';
				this.$buefy.toast.open({ message: 'Added', type: 'is-success' });
				await this.loadAll();
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isSavingKey = false;
			}
		},
		confirmDeleteKey(k) {
			this.$buefy.dialog.confirm({
				title: k.comment || k.type,
				message: k.fingerprint,
				confirmText: this.$t('Delete'),
				cancelText: this.$t('Cancel'),
				type: 'is-danger',
				onConfirm: async () => {
					try {
						const res = await this.$api.sshd.deleteKey(this.selectedUser, k.index);
						this.keys = Array.isArray(res.data.data) ? res.data.data : [];
						await this.loadAll();
					} catch (err) {
						this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
					}
				},
			});
		},
		async loadSessions() {
			this.isLoadingSessions = true;
			try {
				const res = await this.$api.sshd.getSessions();
				this.sessions = Array.isArray(res.data.data) ? res.data.data : [];
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isLoadingSessions = false;
			}
		},
		confirmTerminateSession(s) {
			this.$buefy.dialog.confirm({
				title: `${s.user} (PID ${s.pid})`,
				message: 'Terminate SSH session?',
				confirmText: this.$t('Close'),
				cancelText: this.$t('Cancel'),
				type: 'is-danger',
				onConfirm: async () => {
					try {
						await this.$api.sshd.terminateSession(s.pid);
						await this.loadSessions();
					} catch (err) {
						this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
					}
				},
			});
		},
	},
};
</script>

<style lang="scss" scoped>
.ssh-panel-card {
	width: 100%;
	max-width: 620px;
}

.ssh-form {
	border: 1px solid rgba(0, 0, 0, 0.08);
	background: rgba(0, 0, 0, 0.02);
}

.ssh-row {
	border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	&:last-child {
		border-bottom: none;
	}
}

.key-meta {
	min-width: 0;
}

.key-fp {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
</style>
