import appCategories from './appCategories.js';
import apps from './apps.js';
import batch from './batch.js';
import container from './container.js';
import disks from './disks.js';
import file from './file.js';
import folder from './folder.js';
import image from './image.js';
import port from './port.js';
import sys from './sys.js';
import widgets from './widgets.js';
import storage from './storage.js';
import samba from './samba.js';
import security from './security.js';
import sshd from './sshd.js';
import users from "./users.js";
import local_storage from "./local_storage.js";
import driver from './driver.js';
import cloud from './cloud.js';

export default {
	// Apps
	appCategories,
	apps,
	container,
	// Files
	file,
	folder,
	image,
	batch,
	// Devices
	disks,
	storage,
	samba,
	driver,
	cloud,
	// System
	sys,
	widgets,
	port,
	security,
	sshd,
	// User
	users,
	local_storage,
}