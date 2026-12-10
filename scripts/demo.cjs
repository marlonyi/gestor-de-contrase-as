/**
 * Modo demo: abre AegisVault con una bóveda de ejemplo ya poblada.
 * Usa una carpeta temporal propia, así que nunca toca tus bóvedas reales.
 * Cada vez que se ejecuta, la demo empieza de cero.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const PASSWORD = 'Demo-AegisVault-2026';
const DEMO_DIR = path.join(os.tmpdir(), 'aegisvault-demo');

fs.rmSync(DEMO_DIR, { recursive: true, force: true });
app.setPath('userData', path.join(DEMO_DIR, 'userData'));
app.setPath('documents', path.join(DEMO_DIR, 'documents'));

require('../dist-electron/electron/main.js');

const base = { tags: [], favorite: false };
const login = (title, username, password, url, extra = {}) => ({
  ...base,
  category: 'login',
  title,
  username,
  password,
  url,
  ...extra,
});

const ENTRIES = [
  { ...base, category: 'identity', title: 'Pasaporte', fullName: 'Ana Pérez Gómez', email: 'ana.perez@ejemplo.com', phone: '+57 300 000 0000', documentId: 'AB1234567', tags: ['personal'] },
  { ...base, category: 'note', title: 'Wi-Fi de casa', notes: 'Red: Casa-Perez\nClave: ejemplo-wifi-2026\nEl router está detrás del televisor.', tags: ['hogar'] },
  { ...base, category: 'card', title: 'Mastercard Ahorros', cardHolder: 'Ana Pérez', cardNumber: '5555555555554444', cardExpiry: '08/28', cardCvv: '456', tags: ['finanzas'] },
  { ...base, category: 'card', title: 'Visa Principal', cardHolder: 'Ana Pérez', cardNumber: '4111111111111111', cardExpiry: '12/29', cardCvv: '123', tags: ['finanzas'], favorite: true },
  login('Discord', 'anaperez', 'R7!kq2Zp#9vLm4Xs', 'https://discord.com'),
  login('PayPal', 'ana.perez@ejemplo.com', 'Wm3$hT8nQz!5cVb1Yk', 'https://paypal.com', { tags: ['finanzas'], totpSecret: 'JBSWY3DPEHPK3PXP' }),
  login('Instagram', 'ana.perez', 'verano2024', 'https://instagram.com', { tags: ['social'] }),
  login('Netflix', 'ana.perez@ejemplo.com', 'verano2024', 'https://netflix.com', { tags: ['ocio'] }),
  login('GitHub', 'anaperez-dev', 'p9#Lx2!vQm7$Rt4Kz8', 'https://github.com', { tags: ['trabajo'], totpSecret: 'JBSWY3DPEHPK3PXP', favorite: true }),
  login('Gmail', 'ana.perez@ejemplo.com', 'Hn6!bV3@xK9#qW2$mD5', 'https://mail.google.com', { tags: ['correo'], totpSecret: 'JBSWY3DPEHPK3PXP', favorite: true }),
  login('Spotify', 'ana.perez@ejemplo.com', 'Xk9#mP2$vL7@qR4!nT8', 'https://spotify.com', { tags: ['ocio'], totpSecret: 'JBSWY3DPEHPK3PXP', favorite: true }),
];

// Estas dos van directo a la papelera para que esa vista también tenga contenido
const TRASHED = [
  login('Dropbox', 'ana.perez@ejemplo.com', 'clave-antigua-1', 'https://dropbox.com'),
  login('Twitch', 'anaperez', 'clave-antigua-2', 'https://twitch.tv'),
];

app.whenReady().then(() => {
  const win = BrowserWindow.getAllWindows()[0];
  win.webContents.once('did-finish-load', async () => {
    await win.webContents.executeJavaScript(`(async () => {
      const api = window.vaultApi;
      await api.createVault({
        filePath: await api.getDefaultVaultPath('Bóveda Demo'),
        vaultName: 'Bóveda Demo',
        masterPassword: ${JSON.stringify(PASSWORD)},
      });
      for (const entry of ${JSON.stringify(TRASHED)}) {
        const res = await api.saveEntry(entry);
        await api.deleteEntry(res.entries.find((e) => e.title === entry.title).id);
      }
      for (const entry of ${JSON.stringify(ENTRIES)}) await api.saveEntry(entry);
      await api.lockVault();
    })()`);
    win.reload();
    console.log(`\nDemo lista. Contraseña maestra: ${PASSWORD}\n`);
  });
});
