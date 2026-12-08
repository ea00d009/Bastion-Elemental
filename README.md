# Bastión Elemental

> **Versión actual:** `v0.1.0-beta` (Beta 1)  
> **Desarrollado por:** **EA00D009** (Fabricio Alvarez)

**Bastión Elemental** es un juego de estrategia en tiempo real (**RTS 2D en pixel-art**) para web y **Android**, donde recolectás cuatro recursos, construís tu aldea, evolucionás criaturas elementales a través de tres Eras y enfrentás a una IA rival autónoma hasta destruir el **Bastión Principal enemigo**.

---

## Características principales (Features)

### Estrategia y economía clásica
- **4 recursos estratégicos:**
  - **Bayas:** recolectadas de arbustos; necesarias para entrenar recolectores y criaturas.
  - **Madera Exótica:** talada de árboles; base para construir edificios.
  - **Piedra:** minada de canteras; requerida para estructuras defensivas, Laboratorio y mejoras.
  - **Polvo Estelar:** extraído de vetas cristalinas; esencial para unidades avanzadas, mejoras, evoluciones y saltos de Era.
- **5 edificios funcionales:**
  - **Bastión Principal** (1200 PV): centro de mando, recepción de recursos, entrenamiento de *Brutos*, aura de curación aliada y avance de Era.
  - **Refugio:** incrementa el límite de población en `+5`.
  - **Dojo Elemental:** entrena criaturas de combate y, en Era 3, la unidad de asedio *Terralith*.
  - **Laboratorio Académico** *(Era 2)*: investiga mejoras permanentes (`+20% ATQ`, `+20% DEF`, `+25% Recolección`) y desbloquea las evoluciones **Major** y **Rex**.
  - **Torre Energética** *(Era 2)*: defensa automatizada con disparos eléctricos.

### Progresión por 3 Eras y evoluciones
- **Era 1 — Pueblo Inicial:** recolección base, Refugios, Dojo y criaturas iniciales.
- **Era 2 — Era de los Desafíos:** desbloquea Laboratorio Académico, Torres Energéticas y la evolución **Major** (`+35% PV`, `+30% ATQ`).
- **Era 3 — Era del Gran Torneo:** desbloquea la evolución suprema **Rex** (`+75% PV`, `+65% ATQ`, sprites evolucionados) y la unidad de asedio **Terralith**.

### Unidades y Triángulo Elemental (`+50%` de daño)
- **Bruto** *(Obrero)*: recolecta recursos y construye/repara estructuras.
- **Draconis → Major → Rex** *(Fuego — cuerpo a cuerpo)*: `+50%` daño contra **Planta**.
- **Aquarius → Major → Rex** *(Agua — distancia)*: `+50%` daño contra **Fuego**.
- **Botanicus → Major → Rex** *(Planta — tanque)*: `+50%` daño contra **Agua**.
- **Sparklet** *(Rayo — explorador)*: gran velocidad y amplio rango de visión para despejar la niebla de guerra.
- **Terralith** *(Asedio — Era 3)*: coloso blindado con `+150%` de daño contra edificios.

### Motor de juego, IA y experiencia móvil
- **Niebla de guerra en 3 estados:** inexplorado, explorado fuera de visión y visión activa en tiempo real.
- **IA rival autónoma (Facción Roja):** recolecta recursos, construye su propia base, avanza de Era y envía oleadas tácticas crecientes.
- **Minimapa interactivo:** muestra terreno, niebla de guerra, unidades aliadas/enemigas, rectángulo de cámara y alertas de ataque.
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
├── public/
│   └── assets/
│       ├── audio/            # Música de fondo (bgm_battlefield.mp3)
│       └── images/           # Spritesheets de criaturas, edificios y recursos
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
