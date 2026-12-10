import {expect, test} from '@playwright/test';

test.describe('Bastión Elemental — Pruebas E2E Web y Táctil', () => {
  test('carga la pantalla de inicio, abre Cómo Jugar e inicia una batalla sin errores de consola', async ({
    page,
  }) => {
    const errors: string[] = [];
    const failedResponses: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignorar fallos de fuentes externas si el entorno está offline
        if (!text.includes('fonts.googleapis.com')) {
          errors.push(`console.error: ${text}`);
        }
      }
    });

    await page.goto('/');

    // Esperar a que carguen los assets y aparezca el título principal
    await expect(
      page.getByRole('heading', {name: /BASTIÓN ELEMENTAL/i}),
    ).toBeVisible({timeout: 15_000});

    // Probar modal "Cómo Jugar"
    await page.getByRole('button', {name: /Cómo Jugar/i}).click();
    await expect(
      page.getByRole('heading', {name: /CÓMO JUGAR/i}),
    ).toBeVisible();
    await page.getByRole('button', {name: /Cerrar/i}).click();
    await expect(
      page.getByRole('heading', {name: /CÓMO JUGAR/i}),
    ).not.toBeVisible();

    // Iniciar batalla
    await page.getByTestId('start-button').click();

    // Verificar HUD principal activo
    await expect(page.getByText('Era I', {exact: true})).toBeVisible();
    await expect(page.getByText('5/10')).toBeVisible();
    await expect(page.getByLabel(/Pausar simulación/i)).toBeVisible();
    await expect(page.getByLabel(/Cambiar velocidad/i)).toBeVisible();

    // Verificar canvas de juego y minimapa renderizados con tamaño válido
    const canvases = page.locator('canvas');
    await expect(canvases).toHaveCount(2);
    const mainBox = await canvases.first().boundingBox();
    expect(mainBox).not.toBeNull();
    expect(mainBox!.width).toBeGreaterThan(200);
    expect(mainBox!.height).toBeGreaterThan(150);

    // Probar pausa y velocidad 2x
    await page.getByLabel(/Pausar simulación/i).click();
    await expect(page.getByLabel(/Reanudar simulación/i)).toBeVisible();
    await page.getByLabel(/Reanudar simulación/i).click();

    await page.getByLabel(/Cambiar velocidad/i).click();
    await expect(page.getByLabel(/Cambiar velocidad/i)).toContainText('2x');

    // Probar menú de batalla y volver
    await page.getByRole('button', {name: /Menu/i}).click();
    await expect(
      page.getByRole('heading', {name: /MENÚ DE BATALLA/i}),
    ).toBeVisible();
    await page.getByRole('button', {name: /Reanudar/i}).click();
    await expect(
      page.getByRole('heading', {name: /MENÚ DE BATALLA/i}),
    ).not.toBeVisible();

    expect(failedResponses).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('permite entrenar un Bruto y activar modo colocación de Dojo desde el HUD', async ({
    page,
  }) => {
    await page.goto('/?autoplay');

    // Esperar a que esté jugando (autoplay inicia directo)
    await expect(page.getByLabel(/Pausar simulación/i)).toBeVisible({
      timeout: 15_000,
    });

    // El Bastión Azul arranca seleccionado: entrenar un Bruto sube la población de 5/10 a 6/10
    await expect(page.getByText('5/10')).toBeVisible();
    const trainBrutoBtn = page.getByRole('button', {name: /Bruto/i}).first();
    await expect(trainBrutoBtn).toBeVisible();
    await trainBrutoBtn.click();
    await expect(page.getByText('6/10')).toBeVisible();

    // Abrir modo colocación de Dojo y cancelar
    const dojoBtn = page.getByRole('button', {name: /Dojo/i});
    await expect(dojoBtn).toBeVisible();
    await dojoBtn.click();
    await expect(page.getByText(/Colocando Dojo Elemental/i)).toBeVisible();
    await page.getByRole('button', {name: /Cancelar/i}).click();
    await expect(page.getByText(/Colocando Dojo Elemental/i)).not.toBeVisible();

    // Verificar nuevos edificios visibles en la barra de construcción
    await expect(page.getByRole('button', {name: /Almacén/i})).toBeVisible();
    await expect(page.getByRole('button', {name: /Santuario/i})).toBeVisible();
    // Si la barra desborda horizontalmente, navegar con las flechas grandes hasta Obelisco
    const rightArrow = page.getByTestId('dock-scroll-right');
    if (await rightArrow.isVisible()) {
      await rightArrow.click();
      await expect(page.getByTestId('dock-scroll-left')).toBeVisible();
    }
    await expect(page.getByRole('button', {name: /Obelisco/i})).toBeVisible();
  });

  test('muestra una pantalla de inicio limpia y arranca en Nivel 1 Era I', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {name: /BASTIÓN ELEMENTAL/i}),
    ).toBeVisible({timeout: 15_000});

    // Verificar que los bloques removidos no aparecen en la portada
    await expect(page.getByText(/Triángulo Elemental/i)).not.toBeVisible();
    await expect(page.getByText(/Campaña \(5 Niveles\)/i)).not.toBeVisible();
    await expect(page.getByText(/5 Niveles · 5 Eras/i)).not.toBeVisible();

    // Probar selección explícita de Héroe y Mascota
    await page.getByTestId('hero-select-nerida').click();
    await expect(page.getByText(/Control Glacial/i)).toBeVisible();
    await page.getByTestId('pet-select-lobo_glacial').click();
    await expect(page.getByText(/Mordisco Congelante/i)).toBeVisible();

    // Probar selector de mapas en la portada (Hielo, Ríos/Lagos, Aleatorio)
    await page.getByTestId('map-select-hielo').click();
    await expect(page.getByText(/Tundra Helada/i)).toBeVisible();
    await page.getByTestId('map-select-rios').click();
    await expect(page.getByText(/Ríos y Lagos/i)).toBeVisible();

    // Probar toggles de audio/SFX/Assist antes de iniciar partida
    const sfxBtn = page.getByTestId('start-sfx-toggle');
    const musicBtn = page.getByTestId('start-music-toggle');
    await expect(sfxBtn).toContainText('SFX: On');
    await sfxBtn.click();
    await expect(sfxBtn).toContainText('SFX: Off');
    await expect(musicBtn).toContainText('Música: On');
    await musicBtn.click();
    await expect(musicBtn).toContainText('Música: Off');

    await page.getByTestId('start-button').click();
    await expect(page.getByText('Nv. 1', {exact: true})).toBeVisible();
    await expect(page.getByText('Era I', {exact: true})).toBeVisible();
  });

  test('en móvil táctil horizontal no desborda el viewport y activa control de Caja tras tocar', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-landscape-touch',
      'Solo aplica al perfil móvil táctil horizontal',
    );

    await page.goto('/?autoplay');
    await expect(page.getByLabel(/Pausar simulación/i)).toBeVisible({
      timeout: 15_000,
    });

    // Verificar que no hay overflow horizontal en el layout móvil
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Simular toque sobre el canvas para activar el modo táctil y mostrar botón "Caja"
    const canvas = page.locator('canvas').first();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2);

    const cajaBtn = page.getByRole('button', {name: /Caja/i});
    await expect(cajaBtn).toBeVisible();
    await cajaBtn.tap();
    await expect(cajaBtn).toContainText('ON');
  });
});
