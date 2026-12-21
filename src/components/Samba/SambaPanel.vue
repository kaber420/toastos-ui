<template>
	<div class="modal-card samba-panel-card">
		<header class="modal-card-head">
			<div class="is-flex-grow-1 is-flex is-align-items-center">
				<h3 class="title is-header mb-0">{{ $t('Samba (SMB)') }}</h3>
				<b-tag :type="status.running ? 'is-success' : 'is-light'" class="ml-3" rounded>
					{{ status.running ? $t('Running') : $t('Stopped') }}
				</b-tag>
			</div>
			<b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
		</header>

		<section class="modal-card-body">
			<b-tabs v-model="activeTab" :animated="false">
				<!-- Tab 1: Service -->
				<b-tab-item :label="$t('Service')">
					<div class="pt-2">
						<div class="field is-flex is-align-items-center is-justify-content-space-between mb-4">
							<div>
								<p class="has-text-weight-semibold is-size-6">{{ $t('SMB Service') }}</p>
								<p v-if="status.version" class="has-text-grey is-size-7">{{ status.version }}</p>
							</div>
							<b-switch v-model="serviceForm.enabled" :disabled="isSavingService" type="is-primary" />
						</div>

						<b-field :label="$t('Minimum Protocol')">
							<b-select v-model="serviceForm.min_protocol" expanded>
								<option value="SMB3">SMB3 ({{ $t('Recommended') }})</option>
								<option value="SMB2">SMB2</option>
							</b-select>
						</b-field>

						<b-field :label="$t('Encryption')">
							<b-select v-model="serviceForm.encrypt" expanded>
								<option value="desired">desired</option>
								<option value="required">required</option>
								<option value="off">off</option>
							</b-select>
						</b-field>

						<b-field :label="$t('Interfaces')">
							<div v-if="status.available_interfaces.length > 0" class="iface-list">
								<b-checkbox
									v-for="iface in status.available_interfaces"
									:key="iface"
									v-model="serviceForm.interfaces"
									:native-value="iface"
									class="mr-4 mb-2"
								>
									{{ iface }}
								</b-checkbox>
							</div>
							<p v-else class="has-text-grey is-size-7">{{ $t('No interfaces detected') }}</p>
						</b-field>

						<p class="has-text-grey is-size-7 mb-4">
							<code>lo</code> {{ $t('always included') }}.
						</p>

						<div v-if="status.managed && !status.config_valid" class="notification is-danger is-light is-size-7 py-2 px-3 mb-3">
							testparm validation failed.
						</div>

						<div class="is-flex is-justify-content-flex-end">
							<b-button :loading="isSavingService" rounded type="is-primary" @click="saveServiceConfig">
								{{ $t('Apply') }}
							</b-button>
						</div>
					</div>
				</b-tab-item>

				<!-- Tab 2: Shares -->
				<b-tab-item :label="$t('Shares')">
					<div class="pt-2">
						<div class="is-flex is-justify-content-flex-end mb-3">
							<b-button v-if="!showShareForm" rounded size="is-small" type="is-primary" @click="openAddShare">
								{{ $t('Add Share') }}
							</b-button>
						</div>

						<div v-if="showShareForm" class="box is-shadowless share-form mb-4">
							<p class="has-text-weight-semibold mb-3">
								{{ editingShareId ? $t('Edit Share') : $t('Add Share') }}
							</p>
							<b-field :label="$t('Path')">
								<b-input v-model.trim="shareForm.path" placeholder="/mnt/ssd/shared" size="is-small" />
							</b-field>
							<b-field :label="$t('Name')">
								<b-input v-model.trim="shareForm.name" placeholder="shared" size="is-small" />
							</b-field>
							<b-field :label="$t('Guest Access')">
								<b-switch v-model="shareForm.guest_ok" size="is-small" type="is-warning">
									{{ shareForm.guest_ok ? $t('Enabled') : $t('Disabled') }}
								</b-switch>
							</b-field>
							<template v-if="!shareForm.guest_ok && users.length > 0">
								<b-field :label="$t('Read / Write Users')">
									<div class="iface-list">
										<b-checkbox
											v-for="u in users"
											:key="'rw-' + u.username"
											v-model="shareForm.valid_users"
											:native-value="u.username"
											class="mr-3 mb-1"
											size="is-small"
										>
											{{ u.username }}
										</b-checkbox>
									</div>
								</b-field>
								<b-field :label="$t('Read Only Users')">
									<div class="iface-list">
										<b-checkbox
											v-for="u in users"
											:key="'ro-' + u.username"
											v-model="shareForm.read_only_users"
											:native-value="u.username"
											class="mr-3 mb-1"
											size="is-small"
										>
											{{ u.username }}
										</b-checkbox>
									</div>
								</b-field>
							</template>
							<div class="is-flex is-justify-content-flex-end mt-3">
								<b-button class="mr-2" rounded size="is-small" @click="cancelShareForm">
									{{ $t('Cancel') }}
								</b-button>
								<b-button :loading="isSavingShare" rounded size="is-small" type="is-primary" @click="saveShare">
									{{ $t('Save') }}
								</b-button>
							</div>
						</div>

						<div v-if="shares.length === 0" class="has-text-centered has-text-grey is-size-7 py-5">
							{{ $t('No shared folders') }}
						</div>

						<div v-for="sh in shares" :key="sh.id" class="share-row is-flex is-align-items-center is-justify-content-space-between py-2">
							<div class="is-flex-grow-1 mr-3">
								<div class="is-flex is-align-items-center">
									<span class="has-text-weight-semibold is-size-6">{{ sh.name }}</span>
									<b-tag :type="sh.guest_ok ? 'is-warning' : 'is-light'" class="ml-2" size="is-small">
										{{ sh.guest_ok ? 'guest' : '@toastsmb' }}
									</b-tag>
								</div>
								<div class="has-text-grey is-size-7">{{ sh.path }}</div>
								<div v-if="!sh.guest_ok && (sh.valid_users.length || sh.read_only_users.length)" class="is-size-7 mt-1">
									<span v-if="sh.valid_users.length" class="mr-3">RW: {{ sh.valid_users.join(', ') }}</span>
									<span v-if="sh.read_only_users.length">RO: {{ sh.read_only_users.join(', ') }}</span>
								</div>
							</div>
							<div class="buttons mb-0">
								<b-button rounded size="is-small" @click="openEditShare(sh)">{{ $t('Edit') }}</b-button>
								<b-button rounded size="is-small" type="is-danger" outlined @click="confirmDeleteShare(sh)">{{ $t('Delete') }}</b-button>
							</div>
						</div>
					</div>
				</b-tab-item>

				<!-- Tab 3: SMB Users -->
				<b-tab-item :label="$t('Users')">
					<div class="pt-2">
						<p class="has-text-grey is-size-7 mb-3">
							Grupo <code>toastsmb</code> gestionado desde Cuentas.
						</p>
						<div v-if="users.length === 0" class="has-text-centered has-text-grey is-size-7 py-5">
							No users in toastsmb.
						</div>
						<div v-for="u in users" :key="u.username" class="share-row is-flex is-align-items-center is-justify-content-space-between py-2">
							<div>
								<span class="has-text-weight-semibold">{{ u.username }}</span>
								<b-tag :type="u.smb_enabled ? 'is-success' : 'is-light'" class="ml-2" size="is-small">
									{{ u.smb_enabled ? 'SMB OK' : 'No SMB key' }}
								</b-tag>
							</div>
							<div class="buttons mb-0">
								<b-button rounded size="is-small" type="is-primary" outlined @click="openSetPassword(u.username)">
									{{ $t('Password') }}
								</b-button>
								<b-button v-if="u.smb_enabled" rounded size="is-small" type="is-danger" outlined @click="confirmDeleteUser(u.username)">
									{{ $t('Revoke') }}
								</b-button>
							</div>
						</div>

						<div v-if="passwordForm.username" class="box is-shadowless share-form mt-4">
							<p class="has-text-weight-semibold mb-2">
								SMB: <code>{{ passwordForm.username }}</code>
							</p>
							<b-field :label="$t('Password')">
								<b-input v-model="passwordForm.password" password-reveal size="is-small" type="password" />
							</b-field>
							<div class="is-flex is-justify-content-flex-end">
								<b-button class="mr-2" rounded size="is-small" @click="passwordForm.username = ''; passwordForm.password = ''">
									{{ $t('Cancel') }}
								</b-button>
								<b-button :loading="isSavingPassword" rounded size="is-small" type="is-primary" @click="saveUserPassword">
									{{ $t('Save') }}
								</b-button>
							</div>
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
	name: 'SambaPanel',
	data() {
		return {
			activeTab: 0,
			isLoading: false,
			isSavingService: false,
			isSavingShare: false,
			isSavingPassword: false,
			status: {
				running: false,
				enabled: false,
				nmbd_running: false,
				version: '',
				min_protocol: 'SMB3',
				encrypt: 'desired',
				interfaces: [],
				available_interfaces: [],
				config_valid: true,
				managed: false,
			},
			serviceForm: {
				enabled: false,
				min_protocol: 'SMB3',
				encrypt: 'desired',
				interfaces: [],
			},
			shares: [],
			users: [],
			showShareForm: false,
			editingShareId: null,
			shareForm: {
				path: '',
				name: '',
				guest_ok: false,
				valid_users: [],
				read_only_users: [],
			},
			passwordForm: {
				username: '',
				password: '',
			},
		};
	},
	mounted() {
		this.loadAll();
	},
	methods: {
		async loadAll() {
			this.isLoading = true;
			try {
				const [statusRes, sharesRes, usersRes] = await Promise.all([
					this.$api.samba.getServiceStatus(),
					this.$api.samba.getShares(),
					this.$api.samba.getUsers(),
				]);
				const st = statusRes.data.data || {};
				this.status = {
					running: !!st.running,
					enabled: !!st.enabled,
					nmbd_running: !!st.nmbd_running,
					version: st.version || '',
					min_protocol: st.min_protocol || 'SMB3',
					encrypt: st.encrypt || 'desired',
					interfaces: Array.isArray(st.interfaces) ? st.interfaces : [],
					available_interfaces: Array.isArray(st.available_interfaces) ? st.available_interfaces : [],
					config_valid: st.config_valid !== false,
					managed: !!st.managed,
				};
				this.serviceForm = {
					enabled: this.status.running || this.status.enabled,
					min_protocol: this.status.min_protocol,
					encrypt: this.status.encrypt,
					interfaces: [...this.status.interfaces],
				};
				this.shares = (sharesRes.data.data || []).map((s) => ({
					id: s.id,
					name: s.name || (s.path || '').split('/').pop(),
					path: s.path || '',
					guest_ok: !!s.guest_ok,
					valid_users: Array.isArray(s.valid_users) ? s.valid_users : [],
					read_only_users: Array.isArray(s.read_only_users) ? s.read_only_users : [],
				}));
				this.users = Array.isArray(usersRes.data.data) ? usersRes.data.data : [];
			} catch (err) {
				this.$buefy.toast.open({
					message: this.extractErr(err),
					type: 'is-danger',
				});
			} finally {
				this.isLoading = false;
			}
		},
		extractErr(err) {
			return err?.response?.data?.message || err?.message || 'Error';
		},
		async saveServiceConfig() {
			this.isSavingService = true;
			try {
				await this.$api.samba.updateServiceConfig({
					enabled: this.serviceForm.enabled,
					min_protocol: this.serviceForm.min_protocol,
					encrypt: this.serviceForm.encrypt,
					interfaces: this.serviceForm.interfaces,
				});
				this.$buefy.toast.open({ message: 'Saved', type: 'is-success' });
				await this.loadAll();
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isSavingService = false;
			}
		},
		openAddShare() {
			this.editingShareId = null;
			this.shareForm = {
				path: '',
				name: '',
				guest_ok: false,
				valid_users: [],
				read_only_users: [],
			};
			this.showShareForm = true;
		},
		openEditShare(sh) {
			this.editingShareId = sh.id;
			this.shareForm = {
				path: sh.path,
				name: sh.name,
				guest_ok: !!sh.guest_ok,
				valid_users: [...sh.valid_users],
				read_only_users: [...sh.read_only_users],
			};
			this.showShareForm = true;
		},
		cancelShareForm() {
			this.showShareForm = false;
			this.editingShareId = null;
		},
		async saveShare() {
			if (!this.shareForm.path) {
				this.$buefy.toast.open({ message: 'Path required', type: 'is-warning' });
				return;
			}
			this.isSavingShare = true;
			try {
				const payload = {
					path: this.shareForm.path,
					name: this.shareForm.name,
					guest_ok: this.shareForm.guest_ok,
					valid_users: this.shareForm.guest_ok ? [] : this.shareForm.valid_users,
					read_only_users: this.shareForm.guest_ok ? [] : this.shareForm.read_only_users,
				};
				if (this.editingShareId) {
					await this.$api.samba.updateShare(this.editingShareId, payload);
				} else {
					await this.$api.samba.createShare([payload]);
				}
				this.cancelShareForm();
				this.$buefy.toast.open({ message: 'Saved', type: 'is-success' });
				await this.loadAll();
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isSavingShare = false;
			}
		},
		confirmDeleteShare(sh) {
			this.$buefy.dialog.confirm({
				title: sh.name,
				message: sh.path,
				confirmText: this.$t('Delete'),
				cancelText: this.$t('Cancel'),
				type: 'is-danger',
				onConfirm: async () => {
					try {
						await this.$api.samba.deleteShare(sh.id);
						await this.loadAll();
					} catch (err) {
						this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
					}
				},
			});
		},
		openSetPassword(username) {
			this.passwordForm = { username, password: '' };
		},
		async saveUserPassword() {
			if ((this.passwordForm.password || '').length < 6) {
				this.$buefy.toast.open({ message: 'Min 6 chars', type: 'is-warning' });
				return;
			}
			this.isSavingPassword = true;
			try {
				await this.$api.samba.syncUserPassword({
					username: this.passwordForm.username,
					password: this.passwordForm.password,
				});
				this.passwordForm = { username: '', password: '' };
				this.$buefy.toast.open({ message: 'Saved', type: 'is-success' });
				await this.loadAll();
			} catch (err) {
				this.$buefy.toast.open({ message: this.extractErr(err), type: 'is-danger' });
			} finally {
				this.isSavingPassword = false;
			}
		},
		confirmDeleteUser(username) {
			this.$buefy.dialog.confirm({
				title: username,
				message: 'Revoke SMB access?',
				confirmText: this.$t('Revoke'),
				cancelText: this.$t('Cancel'),
				type: 'is-danger',
				onConfirm: async () => {
					try {
						await this.$api.samba.deleteUser(username);
						await this.loadAll();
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
.samba-panel-card {
	width: 100%;
	max-width: 620px;
}

.iface-list {
	display: flex;
	flex-wrap: wrap;
}

.share-form {
	border: 1px solid rgba(0, 0, 0, 0.08);
	background: rgba(0, 0, 0, 0.02);
}

.share-row {
	border-bottom: 1px solid rgba(0, 0, 0, 0.06);
	&:last-child {
		border-bottom: none;
	}
}
</style>
