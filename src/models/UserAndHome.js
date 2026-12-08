/**
 * User Registration, Roles & Household Access Control Module.
 * Supports multiple homes and Owner / Member / Guest role enforcement.
 */

export const Roles = Object.freeze({
  OWNER: 'Owner',
  MEMBER: 'Member',
  GUEST: 'Guest',
});

export class User {
  /**
   * @param {string} id
   * @param {string} name
   * @param {string} email
   * @param {string} role - Roles.OWNER | Roles.MEMBER | Roles.GUEST
   * @param {string[]} [allowedRoomIds] - Used for Guests to restrict accessible rooms
   * @param {string[]} [allowedDeviceIds] - Optional device-level allowlist for Guests
   */
  constructor(id, name, email, role, allowedRoomIds = [], allowedDeviceIds = []) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;
    this.allowedRoomIds = new Set(allowedRoomIds);
    this.allowedDeviceIds = new Set(allowedDeviceIds);
    this.subscribedToAlerts = role !== Roles.GUEST;
  }

  canManageUsersAndHomes() {
    return this.role === Roles.OWNER;
  }

  canManageRulesAndPolicies() {
    return this.role === Roles.OWNER || this.role === Roles.MEMBER;
  }

  /**
   * Checks whether this user may control a given room or device.
   * Owners & Members can control all rooms/devices in their assigned home.
   * Guests are restricted to explicitly granted roomIds or deviceIds.
   */
  canControlDevice(deviceId, roomId = null) {
    if (this.role === Roles.OWNER || this.role === Roles.MEMBER) {
      return true;
    }
    if (this.allowedDeviceIds.has(deviceId)) {
      return true;
    }
    if (roomId && this.allowedRoomIds.has(roomId)) {
      return true;
    }
    return false;
  }

  canControlGroup(roomId) {
    if (this.role === Roles.OWNER || this.role === Roles.MEMBER) {
      return true;
    }
    return Boolean(roomId && this.allowedRoomIds.has(roomId));
  }
}

export class HouseholdAccessManager {
  constructor() {
    /** @type {Map<string, Map<string, User>>} homeId -> (userId -> User) */
    this.homeMemberships = new Map();
    /** @type {Map<string, User>} userId -> User */
    this.users = new Map();
  }

  registerUser(user) {
    this.users.set(user.id, user);
    return user;
  }

  assignUserToHome(homeId, user) {
    this.registerUser(user);
    if (!this.homeMemberships.has(homeId)) {
      this.homeMemberships.set(homeId, new Map());
    }
    this.homeMemberships.get(homeId).set(user.id, user);
  }

  getUsersForHome(homeId) {
    const map = this.homeMemberships.get(homeId);
    return map ? Array.from(map.values()) : [];
  }

  getUser(userId) {
    return this.users.get(userId) || null;
  }

  updateRole(homeId, userId, newRole) {
    const map = this.homeMemberships.get(homeId);
    if (!map || !map.has(userId)) {
      throw new Error(`User ${userId} is not a member of home ${homeId}`);
    }
    const user = map.get(userId);
    user.role = newRole;
    return user;
  }

  setGuestPermissions(userId, allowedRoomIds = [], allowedDeviceIds = []) {
    const user = this.users.get(userId);
    if (!user) throw new Error(`User ${userId} not found`);
    user.allowedRoomIds = new Set(allowedRoomIds);
    user.allowedDeviceIds = new Set(allowedDeviceIds);
    return user;
  }
}
