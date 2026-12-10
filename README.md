<p align="center">
  <img src="docs/banner.svg" alt="AegisVault — Gestor de Contraseñas 100% Offline" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Offline-100%25%20Sin%20Red-CFA049?style=for-the-badge&labelColor=0E131D" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Cifrado-Argon2id%20%2B%20AES--256--GCM-4F7FE8?style=for-the-badge&labelColor=0E131D" alt="Argon2id + AES-256-GCM" />
  <img src="https://img.shields.io/badge/Electron-TypeScript%20%2B%20Three.js-E2DDD3?style=for-the-badge&labelColor=0E131D" alt="Electron + TypeScript + Three.js" />
  <img src="https://img.shields.io/badge/Licencia-MIT-22C55E?style=for-the-badge&labelColor=0E131D" alt="MIT License" />
</p>

---

**AegisVault** es un gestor de contraseñas de escritorio **100% offline y Zero-Knowledge** construido con Electron, TypeScript, React y Three.js. Todas tus credenciales viven cifradas en un **único archivo portable (`.aegis`)** en tu PC o memoria USB, sin servidores, sin nube obligatoria y con bloqueo estricto de red a nivel de motor.

---

## Características de Seguridad

| Capa | Cómo te protege |
| :--- | :--- |
| **Núcleo Blindado (`Argon2id` + `AES-256-GCM`)** | Derivación resistente a GPUs/ASICs (`64 MiB`, `t=3`) + cifrado autenticado por sobre (*Envelope Encryption*) con AAD canónico que detecta cualquier alteración de 1 solo bit. |
| **Interfaz 3D Interactiva (`Three.js` + CSS 3D)** | Puerta blindada 3D con apertura cinematográfica hacia un túnel iluminado, **tarjetas bancarias 3D volteables** (Visa/Mastercard), **núcleo Shamir 3D fragmentado**, **llave USB 3D** y **giroscopio 3D de salud**. |
| **Llave Física Híbrida (USB Keyfile)** | Combina *algo que sabes* (contraseña maestra) + *algo que tienes* (archivo llave en tu memoria USB, detectada automáticamente en Windows). Sin tu USB, la contraseña por sí sola no sirve. |
| **Recuperación Shamir (Tarjetas QR)** | Divide tu clave de recuperación sobre $GF(2^8)$ en $N$ tarjetas QR imprimibles o archivos `.share` con umbral $K$ (ej. **2 de 3** o **3 de 5**). Incluye modo de prueba (*Dry-Run*) y revocación de versiones anteriores. |
| **Bóveda Señuelo (Negación Plausible)** | Todo archivo `.aegis` contiene **2 ranuras cifradas de tamaño uniforme (64 KiB)** en orden aleatorio y sin marcas en el encabezado. Tu contraseña real abre tus cuentas reales; tu contraseña señuelo abre cuentas secundarias creíbles. |
| **Autenticador 2FA (TOTP — RFC 6238)** | Genera códigos de 6 u 8 dígitos cada 30 s totalmente offline desde secretos Base32 o enlaces `otpauth://totp/...`. |
| **Esteganografía Criptográfica en PNG** | Oculta una copia de tu `.aegis` (ya cifrado) en los bits menos significativos (LSB) de una imagen PNG normal para respaldos discretos. |
| **Papelera Blindada + Higiene Activa** | Borrado en 2 niveles (Papelera reversible + borrado definitivo que exige tu **Contraseña Maestra**), auto-limpieza condicional del portapapeles (15 s), escudo anti-miradas al cambiar de ventana y bloqueo automático al suspender Windows. |

---

## Arquitectura Zero-Knowledge

```mermaid
flowchart LR
    UI["Interfaz React + Three.js<br/>(Sandbox · connect-src 'none')"] <--> IPC["Preload Bridge<br/>(contextIsolation: true)"]
    IPC <--> Main["Proceso Principal Node.js<br/>(Único con acceso a DEK en RAM)"]
    Main --> Crypto["Argon2id + AES-256-GCM<br/>Envelope Encryption"]
    Main --> Shamir["Shamir GF(2⁸)<br/>Tarjetas QR / .share"]
    Main --> Stego["Esteganografía LSB<br/>Respaldo en PNG"]
    Crypto --> Disk["Archivo Portable .aegis<br/>(Escritura atómica + .bak)"]
```

---

## Instalación

### Opción A — Para usuarios (Windows `.exe`, sin instalar Node.js)

1. Ve a la sección **Releases** de este repositorio.
2. Descarga una de las dos versiones:
   - **`AegisVault-1.0.0-nsis.exe`**: Instalador clásico con acceso directo en el Escritorio.
   - **`AegisVault-1.0.0-portable.exe`**: Ejecutable portable (doble clic sin instalar nada, ideal para llevar en una USB).
3. **Primera apertura en Windows**: Al ser software open-source sin certificado comercial de pago, Windows SmartScreen puede mostrar *"Windows protegió su PC"*. Haz clic en **Más información → Ejecutar de todas formas**.

---

### Opción B — Para desarrolladores (compilar desde el código fuente)

Requisitos: **Node.js 20+** y **npm**.

```bash
# 1. Clonar el repositorio
git clone https://github.com/TU_USUARIO/aegisvault.git
cd aegisvault

# 2. Instalar dependencias
npm install

# 3. Ejecutar pruebas criptográficas (14/14)
npm test

# 4. Compilar y abrir AegisVault (modo producción 100% offline)
npm start
```

#### Todos los comandos disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm start` | Compila todo (`build`) y abre la aplicación en modo producción (100% sin red). |
| `npm run open` | Abre la aplicación al instante sin volver a compilar (requiere haber compilado al menos una vez). |
| `npm run dev` | Inicia modo desarrollo con recarga en vivo (levanta Vite y Electron en paralelo). |
| `npm run dev:vite` | Inicia únicamente el servidor de desarrollo Vite en `localhost:5173`. |
| `npm run dev:electron` | Compila el proceso principal de Electron y lo abre conectado a Vite (`--dev`). |
| `npm run build` | Compila tanto la interfaz (`dist/`) como el proceso principal de Electron (`dist-electron/`). |
| `npm run build:renderer` | Compila únicamente la interfaz React + Vite en `dist/`. |
| `npm run build:electron` | Compila únicamente los archivos TypeScript de Electron y el núcleo criptográfico en `dist-electron/`. |
| `npm run dist` | Compila y genera en `release/` el **instalador Windows (`.exe`)** y la **versión portable (`.exe`)**. |
| `npm run dist:portable` | Compila y genera únicamente el ejecutable **portable (`.exe`)** en `release/`. |
| `npm run typecheck` | Verifica los tipos de TypeScript sin generar archivos (interfaz + Electron + pruebas). |
| `npm test` | Ejecuta toda la suite de pruebas unitarias e integración criptográfica (`Vitest`, 14 pruebas). |
| `npm run test:watch` | Ejecuta las pruebas en modo observación continua mientras editas código. |

---

## Guía Rápida de Uso

### 1. Primer día: crea tu caja fuerte
1. Abre **AegisVault** y entra a la pestaña **Crear Caja Fuerte**.
2. Escribe un nombre y tu **Contraseña Maestra** (mínimo 8 caracteres; ideal una frase larga única).
3. *(Opcional)* Activa **Exigir llave física en USB** para crear un archivo `.keyfile` en tu memoria USB.
4. Haz clic en **Crear y Entrar**.

### 2. Guarda tus contraseñas en 5 segundos
- Al entrar verás **6 plantillas rápidas** (*Correo, Banco, Red Social, Tarjeta, Nota Privada, Documento*).
- Al escribir el nombre de un servicio conocido (como *Gmail, GitHub, Netflix, Instagram, Spotify, PayPal, Steam*, etc.), AegisVault muestra su **logo oficial 100% offline**.
- Usa el generador criptográfico integrado (`crypto.randomInt`, sin sesgo de módulo) o pega tu clave **2FA (TOTP)**.

### 3. Escudo y Respaldos (recomendado)
Desde la barra lateral entra a **Escudo y Respaldos**:
- **Tarjetas QR de Emergencia**: Genera por ejemplo **3 tarjetas con umbral 2** y guárdalas en lugares distintos. Usa **Comprobar recuperación** para verificarlas al instante.
- **Caja Fuerte Señuelo**: Configura una segunda contraseña distinta para abrir una bóveda secundaria creíble en caso de coacción.
- **Respaldo en Foto PNG**: Guarda tu bóveda cifrada oculta dentro de una imagen PNG normal.

### 4. Escenarios de emergencia
- **Olvidé mi contraseña o perdí mi USB**: En la pantalla de inicio ve a **Recuperar**, selecciona tu `.aegis` y carga tus $K$ archivos `.share` (o códigos de tus QR) para crear una nueva contraseña.
- **Solo tengo mi foto PNG de respaldo**: En la pantalla de inicio haz clic en **Desde foto PNG** para extraer tu `.aegis` intacto.
- **Alguien intentó borrar mis cuentas**: Solo se mueven a la **Papelera Segura** (restaurables en 1 clic). El borrado definitivo exige verificar tu **Contraseña Maestra**.

---

## Copia automática y consulta desde el celular

**Copia automática.** En *Escudo y respaldos → Copia* eliges una carpeta (Google Drive, OneDrive o una USB). Cada vez que la bóveda se guarda, allí queda una copia cifrada. La app de escritorio sigue sin conectarse a internet: la sincronización la hace el programa de la nube.

**Página de consulta.** Es un sitio estático de solo lectura que descifra el archivo `.aegis` dentro del navegador. Su política de seguridad (`connect-src 'none'`) le impide enviar datos a ningún servidor.

```bash
npm run web        # compila y abre la página en este equipo
npm run build:web  # genera dist-web/ para alojarla en un hosting estático con HTTPS
```

Protege con verificación en dos pasos la cuenta donde la alojes: quien pueda cambiar el código de la página podría capturar tu contraseña. No la uses en equipos que no controlas.

---

## Verificación y Auditoría

El núcleo criptográfico es 100% independiente de Electron (`src/core/`) y está cubierto por pruebas automatizadas:
- `tests/crypto.test.ts` — Argon2id, combinación Contraseña + Keyfile, AES-256-GCM, detección de alteración AAD/tag y `zeroize()`.
- `tests/shamir.test.ts` — Inversos multiplicativos en $GF(2^8)$, reconstrucción $K$-de-$N$, fallo con $K-1$ y validación de checksum.
- `tests/vault.test.ts` — Ciclo completo, revocación de versiones Shamir, Negación Plausible (ranuras idénticas) y verificación de contraseña maestra.
- `tests/totp.test.ts` — Vectores oficiales RFC 6238 y parsing de URIs `otpauth://`.
- `tests/stegoPng.test.ts` — Incrustación y extracción LSB bit a bit en PNG.

---

## Licencia

Distribuido bajo licencia **MIT**. Consulta [LICENSE](LICENSE) para más detalles.
