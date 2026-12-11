import { api } from "./service.js";

const PREFIX = "/users"
const PREFIX2 = "/v2/users"

const users = {
	// get all user name [OK]
	getAllUserName() {
		return api.get(`${PREFIX}/name`);
	},

	// delete all user [NOT USE]
	deleteAllUser() {
		return api.delete(`${PREFIX}`);
	},
	// get user status [OK]
	getUserStatus() {
		return api.get(`${PREFIX}/status`);
	},


	// get user current info [OK]
	getUserInfo() {
		return api.get(`${PREFIX}/current`);
	},
	// set user current info [OK]
	setUserInfo(data) {
		return api.put(`${PREFIX}/current`, data);
	},
	// change user password [OK]
	changePassword(data) {
		return api.put(`${PREFIX}/current/password`, data);
	},

	getLinkAppDetail() {
		return api.get(`${PREFIX}/current/custom/link`);
	},

	saveLinkAppDetail(data) {
		return api.post(`${PREFIX}/current/custom/link`, data);
	},

	// delete user [NOT USE]
	deleteUser(id) {
		return api.delete(`${PREFIX}/${id}`);
	},

	// get user image [NOT USE]
	getUserImage(path) {
		return api.get(`${PREFIX}/image`, {
			path: path
		});
	},

	// create or update user image from upload
	setUserImage(key, data) {
		return api.put(`${PREFIX}/current/image/${key}`, data);
	},

	// delete user image [NOT USE]
	deleteUserImage(path) {
		return api.delete(`${PREFIX}/current/image`, {
			path: path
		});
	},


	// get custom storage [OK]
	// free store GET
	getCustomStorage(key) {
		return api.get(`${PREFIX}/current/custom/${key}`);
	},

	// set or update custom storage  [OK]
	// free store POST
	setCustomStorage(key, data) {
		return api.post(`${PREFIX}/current/custom/${key}`, data);
	},

	// delete custom storage  [NOT USE]
	deleteCustomStorage(key) {
		return api.delete(`${PREFIX}/current/custom/${key}`);
	},

	// get user info by user name  [NOT USE]
	getUserInfoByName(username) {
		return api.get(`${PREFIX}/${username}`);
	},


	// register [OK]
	register(username, password, key) {
		return api.post(`${PREFIX}/register`, {
			username: username,
			password: password,
			key: key
		});
	},

	// login [OK]
	login(username, password, otp = "") {
		const payload = {
			username: username,
			password: password
		};
		if (otp && String(otp).trim() !== "") {
			payload.otp = String(otp).trim();
		}
		return api.post(`${PREFIX}/login`, payload);
	},

	logout() {
		return api.post(`${PREFIX}/logout`, {});
	},

	getSessions() {
		return api.get(`${PREFIX}/sessions`);
	},

	revokeSession(id) {
		return api.delete(`${PREFIX}/sessions/${id}`);
	},

	get2FAStatus() {
		return api.get(`${PREFIX}/2fa/status`);
	},

	enroll2FA() {
		return api.post(`${PREFIX}/2fa/enroll`, {});
	},

	confirm2FA(code) {
		return api.post(`${PREFIX}/2fa/confirm`, { code: String(code || "").trim() });
	},

	disable2FA(password, otp = "") {
		return api.post(`${PREFIX}/2fa/disable`, {
			password: password,
			otp: String(otp || "").trim(),
		});
	},

	getOperators() {
		return api.get(`${PREFIX}/operators`);
	},

	createOperator(payload) {
		return api.post(`${PREFIX}/operators`, payload);
	},

	updateOperator(username, payload) {
		return api.put(`${PREFIX}/operators/${username}`, payload);
	},

	deleteOperator(username) {
		return api.delete(`${PREFIX}/operators/${username}`);
	},

	unlockOperator(username) {
		return api.post(`${PREFIX}/operators/${username}/unlock`, {});
	},

	// refresh token [OK]
	refreshToken(refresh_token) {
		return api.post(`${PREFIX}/refresh`, {
			refresh_token: refresh_token
		});
	},

	// get shutcut [OK]
	getShutcutDetail() {
		return api.get(`${PREFIX}/current/custom/shortcut`);
	},

	// save shutcut [OK]
	saveShutcutDetail(data) {
		return api.post(`${PREFIX}/current/custom/shortcut`, data);
	},

	// get user letter [OK]
	getLetter() {
		return api.get(`${PREFIX2}/events`);
	},

	// delete letter [OK]
	delLetter(uuid) {
		return api.delete(`${PREFIX2}/event/${uuid}`);
	},

	// save user avatar 
	saveAvatar(data) {
		return api.put(`${PREFIX}/avatar`, data);
	},

}

export default users;
