import { getSession, setSession, clearSession } from './storage.js';

// Comptes autorisés pour la connexion
const accounts = [
  {
    email: 'admin@app.com',
    password: 'admin123',
    name: 'Administrateur ONDA',
    role: 'ADMIN'
  },
  {
    email: 'user@app.com',
    password: 'user123',
    name: 'Opérateur Escales',
    role: 'OPERATOR'
  }
];

export function getActiveUser() {
  return getSession();
}

export function authenticateUser(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  let matchedAccount = null;
  for (let i = 0; i < accounts.length; i++) {
    if (accounts[i].email === cleanEmail && accounts[i].password === cleanPassword) {
      matchedAccount = accounts[i];
      break;
    }
  }

  if (!matchedAccount) {
    return {
      ok: false,
      message: 'E-mail ou mot de passe incorrect.'
    };
  }

  const sessionUser = {
    email: matchedAccount.email,
    name: matchedAccount.name,
    role: matchedAccount.role
  };

  setSession(sessionUser);
  return { ok: true, user: sessionUser };
}

export function isValidEmail(email) {
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail || cleanEmail.length > 254 || /\s/.test(cleanEmail)) return false;

  const parts = cleanEmail.split('@');
  if (parts.length !== 2) return false;
  const local = parts[0];
  const domain = parts[1];
  if (!local || local.length > 64 || !domain || local.startsWith('.') ||
      local.endsWith('.') || local.includes('..') ||
      !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)) return false;

  const labels = domain.split('.');
  if (labels.length < 2 || labels.some(function (label) {
    return !label || label.length > 63 || label.startsWith('-') || label.endsWith('-') ||
      !/^[a-z0-9-]+$/i.test(label);
  })) return false;

  return /[a-z]/i.test(labels[labels.length - 1]);
}

export function logoutUser() {
  clearSession();
}
