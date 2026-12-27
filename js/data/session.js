// 登入憑證，只存在這台裝置
import { read, write, removeKey } from './storage.js';

export function getSession() { return read('auth_session', null); }
export function saveSession(session) { write('auth_session', session); }
export function clearSession() { removeKey('auth_session'); }
