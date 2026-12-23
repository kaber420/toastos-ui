import { api } from "./service.js";

const PREFIX = "/sys"

const sys = {

	// Get websocket port
	getSocketPort() {
		return api.get(`${PREFIX}/socket-port`);
	},

	// Check if need init
	guideCheck() {
		return api.get(`${PREFIX}/state`);
	},

	// check system version
	getVersion() {
		return api.get(`${PREFIX}/version`);
	},

	// get ToastOS news feed
	getNews() {
		return api.get(`${PREFIX}/news`);
	},

	// get curated recommended apps feed
	getRecommendedApps() {
		return api.get(`${PREFIX}/recommended-apps`);
	},

	// Hardware Info
	hardwareInfo() {
		return api.get(`${PREFIX}/hardware`)
	},

	// get cpu info
	getCpuInfo() {
		return api.get(`${PREFIX}/cpu`);
	},

	// get disk info
	getDiskInfo() {
		return api.get(`${PREFIX}/disk`);
	},

	// get memory info
	getMemoryInfo() {
		return api.get(`${PREFIX}/mem`);
	},

	// get network info
	getNetworkInfo() {
		return api.get(`${PREFIX}/network`);
	},

	// get logs
	getLogs() {
		return api.get(`${PREFIX}/logs`);
	},

	//Get Debug Info
	getDebugInfo() {
		return api.get(`${PREFIX}/debug`);
	},

	// get system utilization
	getUtilization() {
		return api.get(`${PREFIX}/utilization`);
	},

	// proxy request
	getProxyRequestContent(url) {
		return api.get(`${PREFIX}/proxy?url=${url}`)
	},

	// get casaos server port
	getServerPort() {
		return api.get(`/gateway/port`);
	},

	// edit casaos server port
	editServerPort(data) {
		return api.put(`/gateway/port`, data);
	},

	// get usb status
	getUsbStatus() {
		return api.get(`/usb/usb-auto-mount`);
	},

	// Toggle usb auto-mount
	toggleUsbAutoMount(data) {
		return api.put(`/usb/usb-auto-mount`, data);
	},

	// update CasaOS
	updateCasaOS() {
		return api.post(`${PREFIX}/update`);
	},

	// stop casaos
	stopCasaOS() {
		return api.post(`${PREFIX}/stop`);
	},

	//Check web ui Port
	checkUiPort(url) {
		return api.get(url);
	},

	// Get system apps
	getSystemApps() {
		return api.get(`${PREFIX}/apps-state`)
	},

	// Check ssh login
	checkSshLogin(data) {
		return api.post(`${PREFIX}/ssh-login`, data);
	},

	// power -- data:shutdown
	// power -- data:restart
	power(data) {
		return api.put(`${PREFIX}/state/${data}`);
	},

	// Get Host Network Interface Configuration (DHCP / Static IP)
	getNetworkConfig() {
		return api.get(`${PREFIX}/network-config`);
	},

	// Update Host Network Interface Configuration
	updateNetworkConfig(data) {
		return api.put(`${PREFIX}/network-config`, data);
	},

	// Host Routing Table (NetworkManager)
	getRoutes() {
		return api.get(`${PREFIX}/routes`);
	},

	addRoute(data) {
		return api.post(`${PREFIX}/routes`, data);
	},

	updateRoute(data) {
		return api.put(`${PREFIX}/routes`, data);
	},

	deleteRoute(data) {
		return api.delete(`${PREFIX}/routes`, { data });
	},

	// VLAN 802.1Q Management (NetworkManager)
	getVlans() {
		return api.get(`${PREFIX}/network/vlans`);
	},

	createVlan(data) {
		return api.post(`${PREFIX}/network/vlans`, data);
	},

	updateVlan(name, data) {
		return api.put(`${PREFIX}/network/vlans/${encodeURIComponent(name)}`, data);
	},

	deleteVlan(name) {
		return api.delete(`${PREFIX}/network/vlans/${encodeURIComponent(name)}`);
	},

	// Get Host Network Features (Port 53, IP Forwarding, BBR)
	getNetworkFeatures() {
		return api.get(`${PREFIX}/network-features`);
	},

	// Update Host Network Features
	updateNetworkFeatures(data) {
		return api.put(`${PREFIX}/network-features`, data);
	},

	// ZeroTier Management
	getZeroTierStatus() {
		return api.get(`${PREFIX}/zerotier`);
	},

	installZeroTier() {
		return api.post(`${PREFIX}/zerotier/install`, {}, { timeout: 180000 });
	},

	setZeroTierService(data) {
		return api.put(`${PREFIX}/zerotier/service`, data);
	},

	joinZeroTierNetwork(data) {
		return api.post(`${PREFIX}/zerotier/network`, data);
	},

	leaveZeroTierNetwork(networkId) {
		return api.delete(`${PREFIX}/zerotier/network/${networkId}`);
	},

	// Open Ports Viewer
	getOpenPorts() {
		return api.get(`${PREFIX}/ports/open`);
	},
}
export default sys;
