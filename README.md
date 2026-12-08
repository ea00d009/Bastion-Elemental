# Bastión Elemental

<p align="center">
  <img src="docs/images/captura-portada.jpg" alt="Bastión Elemental - Captura del juego" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3" />
  <img src="https://img.shields.io/badge/HTML5_Canvas-2D-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5 Canvas 2D" />
  <img src="https://img.shields.io/badge/Capacitor-7-119EFF?style=for-the-badge&logo=capacitor&logoColor=white" alt="Capacitor 7" />
  <img src="https://img.shields.io/badge/Android-API_35-3DDC84?style=for-the-badge&logo=android&logoColor=black" alt="Android API 35" />
  <img src="https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" />
  <img src="https://img.shields.io/badge/Gradle-8.11-02303A?style=for-the-badge&logo=gradle&logoColor=white" alt="Gradle 8.11" />
</p>

> **Versión actual:** `v0.1.0-beta` (Beta 1)  
> **Desarrollado por:** **EA00D009** (Fabricio Alvarez)

## Descargar demo para Android (APK)

<p align="center">
  <a href="https://github.com/ea00d009/bastion-elemental/raw/main/releases/Bastion-Elemental-v0.1.0-beta.apk">
    <img src="https://img.shields.io/badge/Descargar_APK_Demo-v0.1.0--beta_(19.8_MB)-3DDC84?style=for-the-badge&logo=android&logoColor=black" alt="Descargar Bastión Elemental APK Beta 1" />
  </a>
</p>

- **Descarga directa:** [Bastion-Elemental-v0.1.0-beta.apk](https://github.com/ea00d009/bastion-elemental/raw/main/releases/Bastion-Elemental-v0.1.0-beta.apk) *(Android 6.0+ / API 23+, ~19.8 MB, 100% offline)*
- **Instalación:** descargá el archivo `.apk` en tu celular, abrilo y habilitá **Instalar apps desconocidas** si Android lo solicita *(al ser una beta de prueba fuera de Google Play, seleccioná **Instalar de todas formas** si aparece el aviso de Play Protect)*.

**Bastión Elemental** es un juego de estrategia en tiempo real (**RTS 2D en pixel-art**) para web y **Android**, donde recolectás cuatro recursos, construís tu aldea, evolucionás criaturas elementales a través de tres Eras y enfrentás a una IA rival autónoma hasta destruir el **Bastión Principal enemigo**.

---

## Galería de sprites

### Criaturas y evoluciones

| Unidad | Forma Base | Evolución Rex *(Era 3)* | Tipo / Rol | Ventaja y especialidad |
| :---: | :---: | :---: | :---: | --- |
| **Bruto** | <img src="docs/images/sprites/bruto.gif" alt="Bruto" width="84" /> | — | Obrero | Recolecta los 4 recursos y construye o repara edificios |
| **Draconis** | <img src="docs/images/sprites/draconis.gif" alt="Draconis" width="84" /> | <img src="docs/images/sprites/draconis_rex.gif" alt="Draconis Rex" width="84" /> | Fuego *(Cuerpo a cuerpo)* | `+50%` daño contra **Planta** |
| **Aquarius** | <img src="docs/images/sprites/aquarius.gif" alt="Aquarius" width="84" /> | <img src="docs/images/sprites/aquarius_rex.gif" alt="Aquarius Rex" width="84" /> | Agua *(Distancia)* | `+50%` daño contra **Fuego** |
| **Botanicus** | <img src="docs/images/sprites/botanicus.gif" alt="Botanicus" width="84" /> | <img src="docs/images/sprites/botanicus_rex.gif" alt="Botanicus Rex" width="84" /> | Planta *(Tanque)* | `+50%` daño contra **Agua** |
| **Sparklet** | <img src="docs/images/sprites/sparklet.gif" alt="Sparklet" width="84" /> | — | Rayo *(Explorador)* | Alta velocidad y gran visión para despejar la niebla de guerra |
| **Terralith** | <img src="docs/images/sprites/terralith.png" alt="Terralith" width="84" /> | — | Asedio *(Era 3)* | Coloso blindado con `+150%` de daño contra edificios |

### Edificios

| <img src="docs/images/sprites/bastion_principal.png" alt="Bastión Principal" width="96" /> | <img src="docs/images/sprites/refugio_house.png" alt="Refugio" width="96" /> | <img src="docs/images/sprites/dojo_elemental.png" alt="Dojo Elemental" width="96" /> | <img src="docs/images/sprites/laboratorio_academico.png" alt="Laboratorio Académico" width="96" /> | <img src="docs/images/sprites/torre_energetica.png" alt="Torre Energética" width="96" /> |
| :---: | :---: | :---: | :---: | :---: |
| **Bastión Principal** | **Refugio** | **Dojo Elemental** | **Laboratorio Académico** | **Torre Energética** |
| Centro de mando (1200 PV), entrena Brutos, cura aliados y avanza de Era | Aumenta el límite de población en `+5` | Entrena criaturas de combate y *Terralith* (Era 3) | *(Era 2)* Investiga mejoras y evoluciones **Major** / **Rex** | *(Era 2)* Defensa automática con rayos eléctricos |

### Recursos del mapa

| <img src="docs/images/sprites/berry_bush.png" alt="Bayas" width="84" /> | <img src="docs/images/sprites/exotic_tree.png" alt="Madera Exótica" width="84" /> | <img src="docs/images/sprites/stone_quarry.png" alt="Piedra" width="84" /> | <img src="docs/images/sprites/stardust_vein.png" alt="Polvo Estelar" width="84" /> |
| :---: | :---: | :---: | :---: |
| **Bayas** | **Madera Exótica** | **Piedra** | **Polvo Estelar** |
| Alimento para entrenar obreros y criaturas | Base para levantar todos los edificios | Torres defensivas, Laboratorio y mejoras | Evoluciones, unidades avanzadas y saltos de Era |

---

## Características principales (Features)

### Progresión por 3 Eras y evoluciones
- **Era 1 — Pueblo Inicial:** recolección base, Refugios, Dojo Elemental y criaturas iniciales.
- **Era 2 — Era de los Desafíos:** desbloquea Laboratorio Académico, Torres Energéticas, mejoras permanentes (`+20% ATQ`, `+20% DEF`, `+25% Recolección`) y la evolución **Major** (`+35% PV`, `+30% ATQ`).
- **Era 3 — Era del Gran Torneo:** desbloquea la evolución suprema **Rex** (`+75% PV`, `+65% ATQ`, sprites evolucionados) y la unidad de asedio **Terralith**.

### Motor de juego, IA y experiencia móvil
- **Niebla de guerra en 3 estados:** inexplorado, explorado fuera de visión y visión activa en tiempo real.
- **IA rival autónoma (Facción Roja):** recolecta recursos, construye su propia base, avanza de Era y envía oleadas tácticas crecientes.
- **Minimapa interactivo:** muestra terreno, niebla de guerra, unidades aliadas/enemigas, rectángulo de cámara y alertas visuales/sonoras de ataque.
- **Controles duales (Desktop + Táctil nativo):**
  - *PC:* clic izquierdo / caja de selección por arrastre, clic derecho contextual inteligente, cámara con `WASD` / flechas / bordes, pausa con `Espacio` y velocidad `1x / 2x` con `V`.
  - *Android / Táctil:* interacción directa sin pad virtual (toque contextual para mover/recolectar/atacar/construir, arrastre para mover cámara, botón de caja de selección táctil, orientación horizontal automática y pantalla completa inmersiva).
- **Audio completo offline:** música de fondo en bucle continuo sin cortes (Web Audio API con crossfade) y efectos de sonido retro sintetizados en tiempo real.
- **Persistencia local:** guarda automáticamente la mejor puntuación en `localStorage` y funciona **100% offline** en Android.

---

## Stack tecnológico

| Capa | Tecnología | Uso |
| --- | --- | --- |
| **Interfaz / UI** | **React 18** + **TypeScript 5** | HUD, menús, pantalla de inicio, pausa, tutorial y pantallas de victoria/derrota |
| **Estilos** | **Tailwind CSS 3** + **PostCSS** + **Lucide React** | Diseño responsive adaptado a desktop y móvil horizontal + iconografía |
| **Motor 2D** | **HTML5 Canvas 2D** | Renderizado del mapa (`2600×2000`), spritesheets animados (`SpriteRenderer`), partículas, proyectiles, niebla de guerra y minimapa |
| **Audio** | **Web Audio API** | Música de fondo en loop sin cortes (`BackgroundMusic.tsx`) y SFX procedurales (`gameAudio`) |
| **Empaquetador Web** | **Vite 6** (`@vitejs/plugin-react`) | Desarrollo rápido y build optimizado de producción (`dist/`) |
| **Empaquetado Android** | **Capacitor 7** (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) | Contenedor nativo Android offline con WebView optimizado |
| **Compilación Android** | **Gradle 8.11** + **Android SDK (API 35 / minSdk 23)** + **Java 21** | Generación de APK, modo inmersivo (`MainActivity.java`) y orientación `sensorLandscape` |

---

## Estructura del proyecto

```text
bastion-elemental/
├── android/                  # Proyecto nativo Android generado con Capacitor
│   └── app/src/main/
│       ├── AndroidManifest.xml
│       ├── java/.../MainActivity.java   # Pantalla completa inmersiva y pantalla activa
│       └── res/mipmap-*/                # Íconos de la aplicación
├── docs/
│   └── images/               # Captura de portada y galería de sprites para el README
├── public/
│   └── assets/
│       ├── audio/            # Música de fondo (bgm_battlefield.mp3)
│       └── images/           # Spritesheets originales de criaturas, edificios y recursos
├── releases/
│   └── Bastion-Elemental-v0.1.0-beta.apk  # APK demo compilado listo para instalar en Android
├── src/
│   ├── App.tsx               # Bucle principal, HUD, entrada y menús
│   ├── rtsEngine.ts          # Simulación RTS, combate, IA enemiga, fog of war y render
│   ├── rtsTypes.ts           # Tipos del mundo, unidades, edificios y HUD
│   ├── constants.ts          # Balanceo, costos, Eras, mejoras y paleta visual
│   ├── SpriteRenderer.ts     # Reproductor de animaciones por spritesheet
│   ├── TouchControls.tsx     # Detección y gestión de controles táctiles
│   ├── index.tsx             # Punto de entrada React
│   ├── index.css             # Configuración Tailwind y estilos base móviles
│   └── utils/                # Audio (BackgroundMusic), helpers y adaptador offline
├── capacitor.config.ts       # Configuración de Capacitor (appId, appName, webDir)
├── vite.config.ts            # Configuración de Vite (base relativa para Capacitor)
├── build-apk.ps1             # Script PowerShell para compilar el APK en un paso
└── package.json
```

---

## Cómo ejecutar y compilar

### Requisitos previos
- **Node.js** 18+ (recomendado 20/22/24) y `npm`
- Para compilar el APK de Android: **JDK 21** y **Android SDK (API 35 / Build-Tools 34–35)**

### 1. Instalar dependencias
```bash
npm install
```

### 2. Ejecutar en navegador (desarrollo)
```bash
npm run dev
```

### 3. Compilar build web de producción
```bash
npm run build
```

### 4. Sincronizar y compilar el APK para Android
```bash
npx cap sync android
cd android
./gradlew assembleDebug
```
*(En Windows PowerShell también podés ejecutar directamente `.\build-apk.ps1` desde la raíz del proyecto).*

El APK generado queda en:
```text
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Hoja de ruta / Próximas mejoras (post-Beta 1)
- Ajustes de ergonomía táctil y balanceo a partir de pruebas en dispositivos reales.
- Generación de build de producción firmado (`.aab` / `.apk` release) para distribución.
- Nuevos mapas y niveles de dificultad para la IA rival.

---

## Créditos
Desarrollado por **EA00D009 (Fabricio Alvarez)**.
