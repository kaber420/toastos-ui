/*
 * @Author: Jerryk jerry@icewhale.org
 * @Date: 2022-07-27 13:49:25
 * @LastEditors: Jerryk jerry@icewhale.org
 * @LastEditTime: 2022-07-27 13:55:00
 * @FilePath: /CasaOS-UI/src/service/samba.js
 * @Description:
 *
 * Copyright (c) 2022 by IceWhale, All Rights Reserved.
 */
import {api} from "./service.js";

const PREFIX = "/samba";
const samba = {
	//  Connections
	// get the list of samba connections
	getConnections() {
		return api.get(`${PREFIX}/connections`);
	},

	// create a connection
	createConnection(data) {
		return api.post(`${PREFIX}/connections`, data);
	},

	// Delete a connection
	deleteConnection(id) {
		return api.delete(`${PREFIX}/connections/${id}`);
	},

	// Service
	getServiceStatus() {
		return api.get(`${PREFIX}/service/status`);
	},

	updateServiceConfig(data) {
		return api.put(`${PREFIX}/service/config`, data);
	},

	// Users
	getUsers() {
		return api.get(`${PREFIX}/users`);
	},

	syncUserPassword(data) {
		return api.post(`${PREFIX}/users`, data);
	},

	deleteUser(username) {
		return api.delete(`${PREFIX}/users/${encodeURIComponent(username)}`);
	},

	// Shares
	// get share list
	getShares() {
		return api.get(`${PREFIX}/shares`);
	},

	// create a share
	createShare(data) {
		return api.post(`${PREFIX}/shares`, data);
	},

	// update a share
	updateShare(id, data) {
		return api.put(`${PREFIX}/shares/${id}`, data);
	},

	// delete a share
	deleteShare(id) {
		return api.delete(`${PREFIX}/shares/${id}`);
	},
}
export default samba;
