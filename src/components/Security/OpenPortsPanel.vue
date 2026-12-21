<template>
	<div :class="embedded ? 'ports-embedded' : 'modal-card ports-panel-card'">
		<header v-if="!embedded" class="modal-card-head">
			<div class="is-flex-grow-1 is-flex is-align-items-center">
				<h3 class="title is-header mb-0">Open Ports</h3>
				<b-tag class="ml-3" rounded type="is-light">{{ filteredPorts.length }}</b-tag>
			</div>
			<b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
		</header>

		<section :class="embedded ? 'pt-2 is-relative' : 'modal-card-body'">
			<div class="is-flex is-flex-wrap-wrap is-align-items-center mb-3 ports-toolbar">
				<b-input
					v-model.trim="search"
					class="is-flex-grow-1 mr-2 mb-2"
					icon="magnify"
					placeholder="Filter port, address, process..."
					size="is-small"
				/>
				<b-select v-model="exposureFilter" class="mr-2 mb-2" size="is-small">
					<option value="all_filter">All exposures</option>
					<option value="all">All interfaces</option>
					<option value="internal">Internal</option>
					<option value="localhost">Localhost</option>
				</b-select>
				<b-button :loading="isLoading" class="mb-2" rounded size="is-small" @click="loadPorts">
					{{ $t('Refresh') }}
				</b-button>
			</div>

			<div v-if="!isLoading && filteredPorts.length === 0" class="has-text-centered has-text-grey is-size-7 py-5">
				No listening ports found.
			</div>

			<div v-else class="table-container mb-0">
				<table class="table is-fullwidth is-narrow is-hoverable is-size-7">
					<thead>
						<tr>
							<th>Port</th>
							<th>Proto</th>
							<th>Address</th>
							<th>Exposure</th>
							<th>Process</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="(p, idx) in filteredPorts" :key="`${p.protocol}-${p.port}-${p.address}-${p.process}-${idx}`">
							<td class="has-text-weight-semibold is-family-monospace">{{ p.port }}</td>
							<td class="is-uppercase">{{ p.protocol }}</td>
							<td class="is-family-monospace">{{ p.address }}</td>
							<td>
								<b-tag :type="exposureTagType(p.exposure)" size="is-small">
									{{ exposureLabel(p.exposure) }}
								</b-tag>
							</td>
							<td>
								<span v-if="p.process">{{ p.process }}</span>
								<span v-else class="has-text-grey">-</span>
								<span v-if="p.pid" class="has-text-grey ml-1">({{ p.pid }})</span>
								<b-tag v-if="p.container" class="ml-2" size="is-small" type="is-info is-light">
									{{ p.container }}
								</b-tag>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</section>

		<b-loading v-model="isLoading" :is-full-page="false" />
	</div>
</template>

<script>
export default {
	name: 'OpenPortsPanel',
	props: {
		embedded: {
			type: Boolean,
			default: false,
		},
	},
	data() {
		return {
			isLoading: false,
			ports: [],
			search: '',
			exposureFilter: 'all_filter',
		};
	},
	computed: {
		filteredPorts() {
			const q = this.search.toLowerCase();
			return this.ports.filter((p) => {
				if (this.exposureFilter !== 'all_filter' && p.exposure !== this.exposureFilter) {
					return false;
				}
				if (!q) {
					return true;
				}
				return (
					String(p.port).includes(q) ||
					(p.protocol || '').toLowerCase().includes(q) ||
					(p.address || '').toLowerCase().includes(q) ||
					(p.process || '').toLowerCase().includes(q) ||
					(p.container || '').toLowerCase().includes(q)
				);
			});
		},
	},
	mounted() {
		this.loadPorts();
	},
	methods: {
		async loadPorts() {
			this.isLoading = true;
			try {
				const res = await this.$api.sys.getOpenPorts();
				this.ports = Array.isArray(res.data.data) ? res.data.data : [];
			} catch (err) {
				this.$buefy.toast.open({
					message: err?.response?.data?.message || err?.message || 'Error',
					type: 'is-danger',
				});
			} finally {
				this.isLoading = false;
			}
		},
		exposureTagType(exp) {
			if (exp === 'all') return 'is-danger';
			if (exp === 'internal') return 'is-info';
			return 'is-light';
		},
		exposureLabel(exp) {
			if (exp === 'all') return 'All interfaces';
			if (exp === 'internal') return 'Internal';
			return 'Localhost';
		},
	},
};
</script>

<style lang="scss" scoped>
.ports-panel-card {
	width: 100%;
	max-width: 760px;
}

.ports-toolbar {
	gap: 0.25rem;
}
</style>
