<p align="center">
  <img src="docs/banner.svg" alt="AegisVault: tus contraseñas cifradas en un archivo que es solo tuyo" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Cifrado-Argon2id%20%2B%20AES--256--GCM-F2C46D?style=for-the-badge&labelColor=0C0E19" alt="Cifrado Argon2id y AES-256-GCM" />
  <img src="https://img.shields.io/badge/Escritorio-100%25%20offline-4FE0B5?style=for-the-badge&labelColor=0C0E19" alt="App de escritorio 100% offline" />
  <img src="https://img.shields.io/badge/Pruebas-21%20pasando-93C5FD?style=for-the-badge&labelColor=0C0E19" alt="21 pruebas pasando" />
  <img src="https://img.shields.io/badge/Licencia-MIT-E3DFD4?style=for-the-badge&labelColor=0C0E19" alt="Licencia MIT" />
</p>

<p align="center">
  <b><a href="#-instalación">Instalar</a></b> ·
  <b><a href="#-de-principio-a-fin">Cómo se usa</a></b> ·
  <b><a href="#-arquitectura">Arquitectura</a></b> ·
  <b><a href="#-tecnologías">Tecnologías</a></b> ·
  <b><a href="#-preguntas-frecuentes">Preguntas</a></b> ·
  <b><a href="#-en-el-celular">Celular</a></b> ·
  <b><a href="https://marlonyi.github.io/gestor-de-contrase-as/">App del celular ↗</a></b>
</p>

**AegisVault** es un gestor de contraseñas de escritorio. Todo lo que guardas vive cifrado en **un solo archivo `.aegis`** que tú controlas: sin cuentas, sin servidores y sin suscripciones. Si quieres, deja una copia automática en tu nube y consúltala desde el celular con una app que se instala desde el navegador.

<p align="center">
  <img src="docs/apertura.gif" alt="Al escribir la contraseña maestra, la puerta de la bóveda se abre en 3D" width="85%" />
</p>

---

## 🖼 Un vistazo

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/boveda.jpg" alt="Lista de cuentas con el detalle y el código 2FA de una de ellas" /><p align="center"><b>Tus cuentas</b><br/><sub>Logos automáticos sin internet y códigos 2FA en vivo</sub></p></td>
    <td width="50%"><img src="docs/capturas/tarjeta.jpg" alt="Tarjeta bancaria en 3D con el número oculto" /><p align="center"><b>Tarjetas en 3D</b><br/><sub>Con el color de tu banco; número y CVV ocultos</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/salud.jpg" alt="Puntaje de salud de contraseñas con avisos de claves débiles y repetidas" /><p align="center"><b>Salud de claves</b><br/><sub>Detecta contraseñas débiles, repetidas o sin 2FA</sub></p></td>
    <td width="50%"><img src="docs/capturas/escudo.jpg" alt="Panel de respaldos con tarjetas QR de emergencia" /><p align="center"><b>Escudo y respaldos</b><br/><sub>Tarjetas QR, copia automática, llave USB y más</sub></p></td>
  </tr>
</table>

<p align="center">
  <img src="docs/capturas/celular-inicio.jpg" alt="App del celular: la bóveda en 3D pidiendo la contraseña maestra" width="26%" />
  &nbsp;&nbsp;
  <img src="docs/capturas/celular-lista.jpg" alt="App del celular: lista de cuentas con el menú de categorías abajo" width="26%" />
  &nbsp;&nbsp;
  <img src="docs/capturas/celular-detalle.jpg" alt="App del celular: detalle de una tarjeta de débito" width="26%" />
  <br/>
  <sub>La misma bóveda, consultada desde el celular. <i>Todos los datos de las capturas son ficticios.</i></sub>
</p>

---

## ✨ Qué puede hacer

| Función | Para qué sirve |
| :--- | :--- |
| 🔐 **Bóveda cifrada** | Cuentas, tarjetas, notas privadas y documentos de identidad en un solo archivo. |
| 📱 **Códigos 2FA** | Genera los códigos de 6 u 8 dígitos (TOTP) sin otra app. |
| ☁️ **Copia automática** | Cada cambio se copia a OneDrive, Google Drive o una USB. Te avisa si falla. |
| 📲 **App para el celular** | Se instala desde el navegador, funciona sin internet y es de solo lectura. |
| 💳 **Tarjetas reconocibles** | Distingue débito de crédito y usa los colores de tu banco, o el que elijas. |
| 🏷 **Logos automáticos** | Reconoce miles de servicios por su nombre o dirección. Si falta uno, súbelo tú. |
| 🧩 **Tarjetas QR de emergencia** | Reparte tu llave en varias tarjetas. Con unas pocas (por ejemplo 2 de 3) recuperas el acceso. |
| 🔑 **Llave física USB** | Además de la contraseña, exige un archivo guardado en tu memoria USB. |
| 🎭 **Bóveda señuelo** | Una segunda contraseña abre cuentas falsas, por si alguien te obliga a abrirla. |
| 🖼 **Respaldo en una foto** | Esconde tu bóveda cifrada dentro de una imagen PNG. |
| 🗑 **Papelera segura** | Lo borrado se puede restaurar. Eliminar para siempre pide tu contraseña. |
| ⏱ **Higiene automática** | Se bloquea sola, limpia el portapapeles y difumina las claves si cambias de ventana. |

---

## 📦 Instalación

### Requisitos

- [Node.js](https://nodejs.org) 20 o superior
- [Git](https://git-scm.com)
- Windows 10 u 11

### En tres pasos

```bash
# 1. Descarga el proyecto
git clone https://github.com/marlonyi/gestor-de-contrase-as.git
cd gestor-de-contrase-as

# 2. Instala las dependencias
npm install

# 3. Abre la aplicación
npm start
```

### ¿Solo quieres probarlo?

```bash
npm run demo
```

Abre la app con una bóveda de ejemplo ya llena. La contraseña maestra es `Demo-AegisVault-2026`. Usa una carpeta temporal, así que no toca tus datos.

### Crear un instalador `.exe`

```bash
npm run dist            # instalador y versión portable en release/
npm run dist:portable   # solo la versión portable (para llevar en una USB)
```

> Como el ejecutable no está firmado, Windows puede mostrar *"Windows protegió su PC"*. Pulsa **Más información → Ejecutar de todas formas**.

---

## 🧭 De principio a fin

```mermaid
flowchart LR
    A([1 · Crear<br/>tu bóveda]) --> B([2 · Guardar<br/>tus claves])
    B --> C([3 · Preparar<br/>emergencias])
    C --> D([4 · Activar<br/>la copia])
    D --> E([5 · Instalar<br/>en el celular])
    E -.si pierdes el PC.-> F([6 · Recuperar<br/>todo])

    classDef paso fill:#111423,stroke:#F2C46D,stroke-width:2px,color:#F5F2EA
    class A,B,C,D,E,F paso
```

### 1 · Crea tu bóveda

1. Abre la app y entra en **Crear**.
2. Ponle nombre y escribe una **contraseña maestra** (mínimo 8 caracteres; mejor una frase de 4 o 5 palabras).
3. *Opcional:* activa **Exigir llave física en USB**.
4. Pulsa **Crear y entrar**.

> [!IMPORTANT]
> Nadie puede restablecer tu contraseña maestra. Si la olvidas y no tienes tarjetas de emergencia, los datos no se pueden recuperar.

### 2 · Guarda tus claves

Pulsa **Guardar contraseña** y elige el tipo: correo, banco, red social, tarjeta, nota o documento. Puedes generar una contraseña segura ahí mismo y pegar el secreto 2FA del servicio. `Ctrl + K` busca y `Ctrl + L` bloquea.

### 3 · Prepárate para una emergencia

En **Escudo y respaldos → Tarjetas QR**, crea por ejemplo **3 tarjetas con un mínimo de 2**, imprímelas y guárdalas en lugares distintos. Usa **Comprobar recuperación** para asegurarte de que funcionan.

### 4 · Activa la copia automática

En **Escudo y respaldos → Copia → Elegir carpeta**, selecciona una carpeta de OneDrive o Google Drive. Desde entonces, cada vez que guardes algo, allí queda una copia cifrada.

<p align="center">
  <img src="docs/flujo.svg" alt="La app cifra en tu PC, la copia cifrada sube a tu nube y la abres desde el celular" width="100%" />
</p>

### 5 · Llévala en el celular

Instala la app y abre tu copia desde la nube. Los pasos están en [En el celular](#-en-el-celular).

### 6 · Si pierdes el PC

| Situación | Qué hacer |
| :--- | :--- |
| Cambiaste de computador | Instala la app, pulsa **Elegir archivo** y selecciona la copia de tu nube. |
| Olvidaste la contraseña o perdiste la USB | Ve a **Recuperar**, elige tu `.aegis` y carga tus tarjetas de emergencia. |
| Solo tienes la foto PNG de respaldo | En la pantalla de inicio pulsa **Desde foto PNG**. |
| Borraste algo por error | Restáuralo desde la **Papelera**. |

---

## 📲 En el celular

La app del celular es una **aplicación web instalable**: no pasa por ninguna tienda y se actualiza sola.

### Instalarla

| Android (Chrome) | iPhone (Safari) |
| :--- | :--- |
| 1. Abre la [app](https://marlonyi.github.io/gestor-de-contrase-as/).<br/>2. Toca **⋮ → Instalar app** (o **Instalar y crear acceso directo → Instalar**).<br/>3. Espera a que aparezca entre tus aplicaciones. | 1. Abre la [app](https://marlonyi.github.io/gestor-de-contrase-as/).<br/>2. Toca **Compartir**.<br/>3. Elige **Agregar a pantalla de inicio**. |

### Usarla

1. Toca **Elegir mi archivo .aegis** y selecciónalo desde tu nube.
2. Escribe tu contraseña maestra y la bóveda se abre.
3. Filtra con el menú de abajo: **Todo, Tarjetas, Cuentas, Notas y Docs**. La estrella muestra tus favoritos.

Solo permite ver y copiar. Se cierra sola tras 3 minutos sin uso o 1 minuto en segundo plano.

> [!WARNING]
> No escribas tu contraseña maestra en un computador que no controlas (por ejemplo, el del trabajo). Consulta desde tu celular.

---

## 🏗 Arquitectura

La interfaz nunca toca las llaves ni el disco: todo pasa por el proceso principal de Electron. La app de escritorio y la del celular comparten el mismo formato y las mismas reglas de cifrado.

```mermaid
flowchart TB
    subgraph PC["💻 App de escritorio · sin red"]
        UI["Interfaz<br/>React + Three.js<br/><i>sandbox</i>"]
        Bridge["Preload<br/><i>contextIsolation</i>"]
        Main["Proceso principal<br/>Node.js"]
        Core["Núcleo criptográfico<br/>src/core"]
        UI <--> Bridge <--> Main --> Core
    end

    File[("Archivo .aegis<br/>escritura atómica + .bak")]
    Cloud[("Copia en tu nube<br/>OneDrive · Drive · USB")]

    subgraph Phone["📱 App del celular · solo lectura"]
        Web["Interfaz React"]
        Worker["Web Worker<br/>Argon2id + WebCrypto"]
        Web <--> Worker
    end

    Main --> File
    Main --> Cloud
    Cloud -. "eliges el archivo" .-> Web

    classDef nodo fill:#111423,stroke:#363F60,color:#F5F2EA
    classDef dato fill:#1B1608,stroke:#F2C46D,color:#FFE3A8
    class UI,Bridge,Main,Core,Web,Worker nodo
    class File,Cloud dato
```

### Cómo se abre una bóveda

```mermaid
sequenceDiagram
    actor Tú
    participant App
    participant KDF as Argon2id
    participant AES as AES-256-GCM
    participant Archivo as .aegis

    Tú->>App: Contraseña maestra (+ llave USB)
    App->>Archivo: Lee encabezado y sal
    App->>KDF: Contraseña + sal (64 MiB, 3 pasadas)
    KDF-->>App: Llave que abre llaves (KEK)
    App->>AES: KEK descifra la llave de datos (DEK)
    AES-->>App: DEK
    App->>AES: DEK descifra tus entradas
    AES-->>App: Datos verificados
    App-->>Tú: Bóveda abierta
```

**Por qué dos llaves:** tus datos se cifran con una llave aleatoria (DEK), y esa llave se guarda cifrada con la que sale de tu contraseña (KEK). Así puedes cambiar la contraseña, o recuperar el acceso con las tarjetas QR, sin alterar el resto.

### Las capas de protección

| Capa | Detalle |
| :--- | :--- |
| **Derivación de llave** | Argon2id con 64 MiB de memoria y 3 pasadas, para encarecer los ataques de fuerza bruta. |
| **Cifrado** | AES-256-GCM. Si alguien modifica un solo bit del archivo, no abre. |
| **Llave USB** | HMAC-SHA512 que combina la contraseña con el archivo llave. |
| **Recuperación** | Secreto compartido de Shamir sobre GF(2⁸): menos tarjetas que el mínimo no revelan nada. |
| **Negación plausible** | Cada archivo tiene dos ranuras del mismo tamaño, en orden aleatorio, una real y otra señuelo o ruido. |
| **Red (escritorio)** | El proceso principal cancela toda petición externa. |
| **Red (celular)** | Política `connect-src 'none'`: una vez cargada, no puede enviar datos. |

### Lo que **no** puede protegerte

- Un equipo con virus o un programa que registre el teclado puede capturar tu contraseña.
- Una contraseña maestra corta o común se puede adivinar si alguien consigue tu archivo.
- Si alguien controla la cuenta donde alojas la página web, puede cambiar su código. Activa la verificación en dos pasos.
- El proyecto no ha pasado por una auditoría de seguridad externa.

---

## 🛠 Tecnologías

| Área | Herramientas |
| :--- | :--- |
| **Escritorio** | ![Electron](https://img.shields.io/badge/Electron_33-2B2E3A?logo=electron&logoColor=9FEAF9) ![Node.js](https://img.shields.io/badge/Node.js-223322?logo=nodedotjs&logoColor=5FA04E) |
| **Interfaz** | ![React](https://img.shields.io/badge/React_18-20232A?logo=react&logoColor=61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-15233B?logo=typescript&logoColor=3178C6) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_3-0F2530?logo=tailwindcss&logoColor=06B6D4) ![Vite](https://img.shields.io/badge/Vite_6-24203A?logo=vite&logoColor=A78BFA) |
| **Celular** | Manifiesto web y *service worker* para instalarla y usarla sin internet |
| **3D y animación** | ![Three.js](https://img.shields.io/badge/Three.js-111111?logo=threedotjs&logoColor=white) ![Motion](https://img.shields.io/badge/Motion-2A2410?logo=framer&logoColor=FFF312) Lenis (scroll suave) |
| **Criptografía** | `node:crypto` · WebCrypto · [`@noble/hashes`](https://github.com/paulmillr/noble-hashes) (Argon2id) |
| **Diseño** | Phosphor Icons · Simple Icons · Oxanium · Manrope · JetBrains Mono |
| **Calidad** | ![Vitest](https://img.shields.io/badge/Vitest-17230F?logo=vitest&logoColor=6E9F18) electron-builder |

Las tipografías e iconos van incluidos en el proyecto: la app no descarga nada al ejecutarse.

---

## 📁 Estructura del proyecto

```
├── electron/            Proceso principal
│   ├── main.ts            Ventana y bloqueo de red
│   ├── ipcHandlers.ts     Operaciones de la bóveda
│   ├── preload.ts         Puente seguro hacia la interfaz
│   ├── storage.ts         Lectura y escritura de archivos
│   └── backup.ts          Copia automática
├── src/
│   ├── core/            Criptografía, sin dependencias de la interfaz
│   │   ├── vault.ts · crypto.ts · aad.ts
│   │   ├── shamir.ts        Tarjetas de recuperación
│   │   ├── stegoPng.ts      Respaldo dentro de una foto
│   │   └── totp.ts · passwordTools.ts
│   ├── renderer/        Interfaz de escritorio (React)
│   └── web/             App del celular
│       ├── WebApp.tsx       Pantallas
│       ├── Intro.tsx        Entrada animada
│       ├── CategoryBar.tsx  Menú de categorías
│       ├── worker.ts        Descifrado en segundo plano
│       └── public/          Iconos y manifiesto
├── tests/               Pruebas automatizadas
├── scripts/demo.cjs     Modo demo
├── vite.offline.ts      Genera el modo sin internet
└── docs/                Imágenes de este documento
```

---

## ⌨️ Comandos

| Comando | Qué hace |
| :--- | :--- |
| `npm start` | Compila y abre la app |
| `npm run open` | Abre la app sin volver a compilar |
| `npm run demo` | Abre la app con datos de ejemplo |
| `npm run dev` | Modo desarrollo con recarga en vivo |
| `npm run web` | Compila y abre la app del celular en tu PC |
| `npm run build` | Compila la app de escritorio |
| `npm run build:web` | Genera la app del celular en `dist-web/` |
| `npm run dist` | Genera los `.exe` para Windows |
| `npm test` | Ejecuta las pruebas |
| `npm run typecheck` | Revisa los tipos de TypeScript |

---

## 🌍 Publica tu propia app del celular

Cualquiera puede usar la app publicada con su propio archivo, pero lo recomendable es que tengas la tuya.

```bash
npm run build:web
cd dist-web
git init -b gh-pages
git add -A
git commit -m "Publica la app del celular"
git push -f https://github.com/TU_USUARIO/TU_REPOSITORIO.git gh-pages
```

Luego, en GitHub: **Settings → Pages → Branch: `gh-pages`**. En un par de minutos estará en `https://TU_USUARIO.github.io/TU_REPOSITORIO/`.

---

## 🧪 Pruebas

```bash
npm test
```

| Archivo | Qué comprueba |
| :--- | :--- |
| `crypto.test.ts` | Argon2id, llave USB, AES-256-GCM y detección de alteraciones |
| `vault.test.ts` | Ciclo completo, recuperación, bóveda señuelo y verificación de contraseña |
| `shamir.test.ts` | Reconstrucción con el mínimo de tarjetas y fallo con una menos |
| `totp.test.ts` | Vectores oficiales del estándar RFC 6238 |
| `stegoPng.test.ts` | La bóveda sale intacta de la imagen |
| `webBackup.test.ts` | La página web abre lo que crea la app; la copia automática funciona y avisa si falla |

---

## ❓ Preguntas frecuentes

<details>
<summary><b>Si alguien clona este repositorio, ¿puede ver mis contraseñas?</b></summary>

No. Aquí solo está el código. Cada persona crea su propia bóveda, y los archivos `.aegis`, `.keyfile` y `.share` están excluidos del repositorio.
</details>

<details>
<summary><b>¿Es seguro guardar el archivo en la nube?</b></summary>

El archivo sube ya cifrado, así que el proveedor no puede leerlo. La seguridad depende de tu contraseña maestra: hazla larga y no la uses en otro sitio. Si usas llave USB, no la guardes en la misma nube.
</details>

<details>
<summary><b>¿Necesito internet?</b></summary>

La app de escritorio no. La del celular solo lo necesita la primera vez y para actualizarse. La copia en la nube la sincroniza el programa de OneDrive o Drive.
</details>

<details>
<summary><b>El selector del celular no muestra mis carpetas de la nube</b></summary>

Algunas apps de nube no comparten todas sus carpetas con el navegador. Descarga el archivo desde la app de tu nube y elígelo desde <i>Descargas</i>. Recuerda descargarlo de nuevo cuando haya cambios.
</details>

<details>
<summary><b>Toco «Instalar» y la app no aparece</b></summary>

En Android, quien arma la aplicación es un servicio de Google y a veces no responde; Chrome puede dejar solo un acceso directo. Prueba a instalar otra app web, como <a href="https://squoosh.app">squoosh.app</a>: si tampoco se instala, el problema es temporal y basta con intentarlo más tarde.
</details>

<details>
<summary><b>¿Por qué se ve el icono un instante al abrir la app?</b></summary>

Es la pantalla de arranque que pone Android en todas las apps instaladas, antes de que cargue la animación. Una app web no puede quitarla.
</details>

<details>
<summary><b>Cambié mi contraseña maestra, ¿qué pasa con la bóveda señuelo?</b></summary>

Se descarta. Vuelve a configurarla en <b>Escudo y respaldos → Señuelo</b>.
</details>

---

## 📄 Licencia

[MIT](LICENSE). Puedes usarlo, modificarlo y compartirlo conservando el aviso de la licencia.
