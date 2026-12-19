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
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail);
}

export function logoutUser() {
  clearSession();
}
