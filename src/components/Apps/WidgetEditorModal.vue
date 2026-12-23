<template>
  <div class="modal-card widget-editor-modal">
    <header class="modal-card-head">
      <div class="is-flex-grow-1">
        <h3 class="title is-header">
          {{ isEdit ? $t('Edit Widget') : $t('Add Widget') }}
        </h3>
      </div>
      <b-icon class="close-button" icon="close-outline" pack="casa" @click.native="$emit('close')" />
    </header>

    <section class="modal-card-body">
      <div class="columns is-multiline is-variable is-2 mb-2">
        <div class="column is-6">
          <b-field :label="$t('Title')">
            <b-input v-model="form.title" placeholder="Server 1" />
          </b-field>
        </div>
        <div class="column is-3">
          <b-field :label="$t('Type')">
            <b-select v-model="form.type" expanded @input="onTypeChange">
              <option value="system">System (ToastOS)</option>
              <option value="docker">Docker</option>
              <option value="host">Host / Port</option>
              <option value="custom_api">Custom API</option>
            </b-select>
          </b-field>
        </div>
        <div class="column is-3">
          <b-field :label="$t('Size')">
            <b-select v-model="form.size" expanded>
              <option value="1x1">1x1</option>
              <option value="2x1">2x1</option>
              <option value="2x2">2x2</option>
            </b-select>
          </b-field>
        </div>
      </div>

      <!-- System target (native ToastOS UtilizationHub) -->
      <div v-if="form.type === 'system'" class="notification is-info is-light py-2 px-3 is-size-7 mb-2">
        Uses live ToastOS telemetry (cpu_percent, cpu_temp, ram_percent, ram_used_gb, disk_percent, disk_used_gb).
      </div>

      <!-- Docker target -->
      <div v-else-if="form.type === 'docker'" class="columns is-variable is-2 mb-2">
        <div class="column is-6">
          <b-field :label="$t('Container')">
            <b-select v-if="dockerContainers.length > 0" v-model="form.container" expanded placeholder="Select container">
              <option v-for="c in dockerContainers" :key="c.name" :value="c.name">
                {{ c.name }} ({{ c.state }})
              </option>
            </b-select>
            <b-input v-else v-model="form.container" list="toast-docker-list" placeholder="container name" />
          </b-field>
          <datalist id="toast-docker-list">
            <option v-for="app in appSuggestions" :key="app" :value="app" />
          </datalist>
        </div>
        <div class="column is-6">
          <b-field :label="$t('Link to app (optional)')">
            <b-select v-model="form.linked_app" expanded>
              <option value="">—</option>
              <option v-for="app in appSuggestions" :key="app" :value="app">
                {{ app }}
              </option>
            </b-select>
          </b-field>
        </div>
      </div>

      <!-- Host target -->
      <div v-else-if="form.type === 'host'" class="columns is-variable is-2 mb-2">
        <div class="column is-3">
          <b-field :label="$t('Protocol')">
            <b-select v-model="form.probe_mode" expanded>
              <option value="http">HTTP</option>
              <option value="tcp">TCP</option>
            </b-select>
          </b-field>
        </div>
        <div class="column is-9">
          <b-field v-if="form.probe_mode === 'tcp'" label="Host:Port">
            <b-input v-model="form.host" placeholder="192.168.1.1:80" />
          </b-field>
          <b-field v-else label="URL">
            <b-input v-model="form.url" placeholder="http://192.168.1.1" />
          </b-field>
        </div>
      </div>

      <!-- Custom API target -->
      <template v-else>
        <div class="columns is-multiline is-variable is-2 mb-2">
          <div class="column is-12">
            <b-field label="API URL (GET)">
              <b-input v-model="form.url" placeholder="http://192.168.1.10:8080/api/stats" />
            </b-field>
          </div>
          <div class="column is-4">
            <b-field :label="$t('Auth')">
              <b-select v-model="form.auth_type" expanded>
                <option value="none">None</option>
                <option value="bearer">Bearer</option>
                <option value="header">Header</option>
              </b-select>
            </b-field>
          </div>
          <div v-if="form.auth_type === 'header'" class="column is-4">
            <b-field label="Header">
              <b-input v-model="form.auth_header" placeholder="X-API-Key" />
            </b-field>
          </div>
          <div v-if="form.auth_type !== 'none'" :class="form.auth_type === 'header' ? 'column is-4' : 'column is-8'">
            <b-field label="Token">
              <b-input
                v-model="form.token"
                :placeholder="hasToken ? 'Saved — leave blank to keep' : 'API token'"
                type="password"
              />
            </b-field>
          </div>
        </div>
      </template>

      <div class="columns is-variable is-2 mb-2">
        <div class="column is-4">
          <b-field :label="$t('Refresh (s)')">
            <b-input v-model.number="form.refresh_sec" max="3600" min="3" type="number" />
          </b-field>
        </div>
        <div class="column is-8">
          <b-field :label="$t('Click URL (optional)')">
            <b-input v-model="form.link_url" placeholder="http://192.168.1.10:8080" />
          </b-field>
        </div>
      </div>

      <hr class="my-3">

      <div class="is-flex is-align-items-center is-justify-content-space-between mb-2">
        <span class="has-text-weight-semibold is-size-6">Blocks</span>
        <div class="is-flex is-align-items-center">
          <b-button class="mr-2" :loading="isTesting" size="is-small" type="is-info is-light" @click="runTest">
            Test
          </b-button>
          <b-button size="is-small" type="is-primary is-light" @click="addBlock">
            + Block
          </b-button>
        </div>
      </div>

      <div v-if="discoveredFields.length > 0" class="mb-2 field-chips">
        <span class="is-size-7 mr-2 has-text-grey">Fields:</span>
        <span
          v-for="f in discoveredFields"
          :key="f"
          class="tag is-small is-light is-clickable mr-1 mb-1"
          @click="applyFieldToLastEmpty(f)"
        >
          {{ f }}
        </span>
      </div>

      <div v-if="testError" class="notification is-danger is-light py-2 px-3 is-size-7 mb-2">
        {{ testError }}
      </div>
      <div v-else-if="testPreview" class="notification is-success is-light py-2 px-3 is-size-7 mb-2">
        OK — {{ testPreview }}
      </div>

      <div v-for="(block, idx) in form.blocks" :key="block.id || idx" class="block-row mb-2 p-2">
        <div class="columns is-multiline is-variable is-1 is-vcentered mb-0">
          <div class="column is-2">
            <b-select v-model="block.type" expanded size="is-small">
              <option value="stat">Stat</option>
              <option value="gauge">Gauge</option>
              <option value="bar">Bar</option>
              <option value="sparkline">Spark</option>
              <option value="list">List</option>
              <option value="carousel">Carousel</option>
              <option value="button">Button</option>
            </b-select>
          </div>
          <div class="column is-3">
            <b-input v-model="block.label" placeholder="Label" size="is-small" />
          </div>
          <div class="column is-3">
            <b-input
              v-if="block.type !== 'button'"
              v-model="block.field"
              :placeholder="block.type === 'list' || block.type === 'carousel' ? 'Array path' : 'Field / JSON path'"
              size="is-small"
            />
            <span v-else class="is-size-7 has-text-grey">Action button</span>
          </div>
          <div class="column is-1">
            <b-input v-if="block.type !== 'button' && block.type !== 'list' && block.type !== 'carousel'" v-model="block.unit" placeholder="%" size="is-small" />
          </div>
          <div class="column is-2">
            <b-select v-model.number="block.span" expanded size="is-small">
              <option :value="1">Half</option>
              <option :value="2">Full</option>
            </b-select>
          </div>
          <div class="column is-1 has-text-right">
            <b-button
              :disabled="form.blocks.length <= 1"
              icon-left="trash-outline"
              icon-pack="casa"
              size="is-small"
              type="is-text"
              @click="removeBlock(idx)"
            />
          </div>

          <!-- Extra options for list / carousel -->
          <template v-if="block.type === 'list' || block.type === 'carousel'">
            <div class="column is-3">
              <b-input v-model="block.label_field" placeholder="Label key (name)" size="is-small" />
            </div>
            <div class="column is-3">
              <b-input v-model="block.value_field" placeholder="Value key (status)" size="is-small" />
            </div>
            <div class="column is-4">
              <b-input v-model="block.sub_field" placeholder="Subtitle key (opt)" size="is-small" />
            </div>
            <div class="column is-2">
              <b-input v-model.number="block.limit" max="20" min="1" placeholder="5" size="is-small" type="number" />
            </div>
          </template>

          <!-- Extra options for button -->
          <template v-else-if="block.type === 'button'">
            <template v-if="form.type === 'docker'">
              <div class="column is-5">
                <b-select v-model="block.docker_action" expanded size="is-small">
                  <option value="restart">Restart</option>
                  <option value="start">Start</option>
                  <option value="stop">Stop</option>
                </b-select>
              </div>
              <div class="column is-7 is-flex is-align-items-center">
                <b-checkbox v-model="block.confirm" size="is-small">
                  Confirm
                </b-checkbox>
              </div>
            </template>
            <template v-else-if="form.type === 'custom_api'">
              <div class="column is-2">
                <b-select v-model="block.action_method" expanded size="is-small">
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </b-select>
              </div>
              <div class="column is-5">
                <b-input v-model="block.action_url" placeholder="https://.../action" size="is-small" />
              </div>
              <div class="column is-3">
                <b-input v-model="block.action_body" placeholder="{}" size="is-small" />
              </div>
              <div class="column is-2 is-flex is-align-items-center">
                <b-checkbox v-model="block.confirm" size="is-small">
                  Confirm
                </b-checkbox>
              </div>
            </template>
          </template>
        </div>
      </div>
    </section>

    <footer class="modal-card-foot is-flex is-align-items-center is-justify-content-flex-end">
      <b-button :label="$t('Cancel')" class="mr-2" rounded @click="$emit('close')" />
      <b-button :label="$t('Save')" :loading="isSaving" rounded type="is-primary" @click="save" />
    </footer>
  </div>
</template>

<script>
function defaultBlocksForType(type) {
  if (type === 'system') {
    return [
      { id: 'b1', type: 'gauge', label: 'CPU', field: 'cpu_percent', unit: '%', span: 1 },
      { id: 'b2', type: 'gauge', label: 'RAM', field: 'ram_percent', unit: '%', span: 1 },
      { id: 'b3', type: 'bar', label: 'Disk', field: 'disk_percent', unit: '%', span: 2 },
    ]
  }
  if (type === 'docker') {
    return [
      { id: 'b1', type: 'gauge', label: 'CPU', field: 'cpu', unit: '%', span: 1 },
      { id: 'b2', type: 'gauge', label: 'RAM', field: 'ram_percent', unit: '%', span: 1 },
      { id: 'b3', type: 'stat', label: 'Status', field: 'status', unit: '', span: 2 },
    ]
  }
  if (type === 'host') {
    return [
      { id: 'b1', type: 'stat', label: 'Status', field: 'status', unit: '', span: 1 },
      { id: 'b2', type: 'stat', label: 'Latency', field: 'latency_ms', unit: 'ms', span: 1 },
    ]
  }
  return [
    { id: 'b1', type: 'gauge', label: 'CPU', field: 'cpu', unit: '%', span: 1 },
    { id: 'b2', type: 'gauge', label: 'RAM', field: 'ram', unit: '%', span: 1 },
    { id: 'b3', type: 'bar', label: 'Disk', field: 'disk', unit: '%', span: 2 },
  ]
}

export default {
  name: 'WidgetEditorModal',
  props: {
    widget: {
      type: Object,
      default: null,
    },
    appSuggestions: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    const w = this.widget
    return {
      isSaving: false,
      isTesting: false,
      testError: '',
      testPreview: '',
      discoveredFields: [],
      dockerContainers: [],
      hasToken: Boolean(w && w.has_token),
      form: w
        ? {
            title: w.title || '',
            size: w.size || '2x2',
            type: w.type || 'system',
            linked_app: w.linked_app || '',
            url: w.url || '',
            host: w.host || '',
            probe_mode: w.probe_mode || 'http',
            container: w.container || '',
            auth_type: w.auth_type || 'none',
            auth_header: w.auth_header || 'X-API-Key',
            token: '',
            refresh_sec: w.refresh_sec || 5,
            link_url: w.link_url || '',
            blocks: (w.blocks || []).map(b => ({ ...b })),
          }
        : {
            title: '',
            size: '2x2',
            type: 'system',
            linked_app: '',
            url: '',
            host: '',
            probe_mode: 'http',
            container: '',
            auth_type: 'none',
            auth_header: 'X-API-Key',
            token: '',
            refresh_sec: 5,
            link_url: '',
            blocks: defaultBlocksForType('system'),
          },
    }
  },
  computed: {
    isEdit() {
      return Boolean(this.widget && this.widget.id)
    },
  },
  mounted() {
    this.loadContainers()
  },
  methods: {
    async loadContainers() {
      try {
        const res = await this.$api.widgets.listContainers()
        this.dockerContainers = res.data?.data || []
      }
      catch {
        this.dockerContainers = []
      }
    },
    onTypeChange(type) {
      if (!this.isEdit) {
        this.form.blocks = defaultBlocksForType(type)
        this.form.refresh_sec = type === 'system' || type === 'docker' ? 5 : 30
        this.discoveredFields = []
        this.testError = ''
        this.testPreview = ''
      }
    },
    addBlock() {
      if (this.form.blocks.length >= 8)
        return
      const id = `b${Date.now().toString(36)}`
      this.form.blocks.push({
        id,
        type: 'stat',
        label: '',
        field: '',
        unit: '',
        span: 1,
        label_field: '',
        value_field: '',
        sub_field: '',
        limit: 5,
        action_method: 'POST',
        action_url: '',
        action_body: '',
        docker_action: 'restart',
        confirm: true,
      })
    },
    removeBlock(idx) {
      if (this.form.blocks.length <= 1)
        return
      this.form.blocks.splice(idx, 1)
    },
    applyFieldToLastEmpty(field) {
      const target = this.form.blocks.find(b => !b.field)
      if (target) {
        target.field = field
        if (!target.label)
          target.label = field.split('.').pop()
      }
    },
    buildPayload() {
      return {
        ...this.form,
        refresh_sec: Number(this.form.refresh_sec) || 30,
        blocks: this.form.blocks.map(b => ({
          ...b,
          span: Number(b.span) === 2 ? 2 : 1,
          limit: b.limit ? Number(b.limit) : undefined,
        })),
      }
    },
    async runTest() {
      this.isTesting = true
      this.testError = ''
      this.testPreview = ''
      try {
        const payload = this.buildPayload()
        if (this.isEdit)
          payload.existing_id = this.widget.id
        const res = await this.$api.widgets.test(payload)
        const d = res.data?.data
        if (d) {
          this.discoveredFields = d.fields || []
          if (d.data?.error) {
            this.testError = d.data.error
          }
          else {
            const summary = (d.data?.blocks || [])
              .map(b => `${b.label || b.id}: ${b.value}${b.unit || ''}`)
              .join(' | ')
            this.testPreview = summary || 'connected'
          }
        }
      }
      catch (err) {
        this.testError = err?.response?.data?.message || err.message || 'Test failed'
      }
      finally {
        this.isTesting = false
      }
    },
    async save() {
      this.isSaving = true
      try {
        const payload = this.buildPayload()
        if (this.isEdit)
          await this.$api.widgets.update(this.widget.id, payload)
        else
          await this.$api.widgets.create(payload)
        this.$emit('saved')
        this.$emit('close')
      }
      catch (err) {
        this.$buefy.toast.open({
          message: err?.response?.data?.message || 'Failed to save widget',
          type: 'is-danger',
        })
      }
      finally {
        this.isSaving = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.widget-editor-modal {
  width: 100%;
  max-width: 44rem;
}

.block-row {
  border-radius: 0.5rem;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.02);
}

.field-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
</style>
