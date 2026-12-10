# Estrategia de Testing — Bastión Elemental

Este proyecto combina un motor RTS 2D en TypeScript puro (`src/rtsEngine.ts`), una interfaz React + HTML5 Canvas (`src/App.tsx`, `src/TouchControls.tsx`) y empaquetado Android con Capacitor 7 (`android/`, `build-apk.ps1`).

El testing está organizado en **3 capas complementarias**:

---

## 1. Pruebas unitarias y simulación headless (Vitest)

Cubren la lógica del motor (`src/rtsEngine.ts`) sin abrir navegador ni emulador:
- Inicialización del mundo, recursos, obreros automáticos y Niebla de Guerra.
- Economía, recolección y tope de población (`Refugio`).
- Validación de colocación de edificios, Eras I–III, entrenamientos y Evoluciones Major/Rex.
- Triángulo elemental (`+50%`), daño de asedio (`+150%`), curación del Bastión y defensa de Torres.
- Condiciones de victoria/derrota y simulación headless de 120 segundos contra la IA Roja.

```bash
npm test            # Ejecuta la suite una vez
npm run test:watch  # Modo interactivo al guardar archivos
npm run typecheck   # Validación estricta de TypeScript (tsc --noEmit)
```

Archivo principal: `src/__tests__/rtsEngine.test.ts` (configurado en `vitest.config.ts`).

---

## 2. Pruebas E2E web y móvil táctil (Playwright)

Ejecutan la app real servida por Vite en Google Chrome con dos perfiles:
- **`desktop-chrome`** (`1280×720`): pantalla de inicio, modal *Cómo Jugar*, inicio de batalla, HUD, pausa, velocidad `2x`, menú de batalla, entrenamiento de Brutos, colocación de Dojo y verificación de cero errores de consola/runtime.
- **`mobile-landscape-touch`** (`844×390`, `hasTouch: true`): verifica que no haya desborde horizontal en móvil horizontal y que los controles táctiles (`Caja ON/OFF`) respondan al tap.

```bash
npm run test:e2e
```

Archivos: `e2e/game.spec.ts` y `playwright.config.ts`.

---

## 3. Smoke testing en Android real / emulador (Google ARTEMIS + MCP)

Reservado para validar el `.apk` generado con `build-apk.ps1` en un dispositivo Android físico o emulador (arranque del WebView de Capacitor, orientación horizontal, pantalla completa inmersiva, gestos táctiles reales y captura de `logcat`).

### Requisitos en el equipo
- **Python 3.12+** y **uv** (ya instalados).
- **Android SDK / ADB** (`%LOCALAPPDATA%\Android\Sdk`, con `platform-tools`, `platforms;android-35` y `build-tools;35.0.0`) y **OpenJDK 21** (`%LOCALAPPDATA%\Android\jdk-21`).
- Un celular conectado con *Depuración USB* o un emulador Android encendido (`adb devices`).

### Instalación rápida de ARTEMIS con Antigravity (MCP)
```powershell
git clone https://github.com/google/artemis.git
cd artemis
uv sync
uv run artemis mcp --install antigravity
adb devices
uv run artemis doctor
```

### Checklist sugerido de smoke test en APK con ARTEMIS
1. Instalar el APK: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`
2. Abrir *Bastión Elemental* y comprobar orientación horizontal inmersiva sin cortes de UI.
3. Tocar **INICIAR BATALLA**, verificar HUD superior (`Era I`, `4/10`) y minimapa inferior derecho.
4. Entrenar un **Bruto**, activar **Caja ON/OFF**, pausar y abrir/cerrar el **Menú de Batalla**.
5. Minimizar la app, volver a abrirla y verificar que no haya *crashes* ni errores críticos en `logcat`.
