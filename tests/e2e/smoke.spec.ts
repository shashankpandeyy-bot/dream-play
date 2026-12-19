import { expect, test } from '@playwright/test';

test('lobby → difficulty → story dream → hint → pause → lobby → duel vs Echo, with no console errors', async ({ page }) => {
  // Software WebGL (SwiftShader) on a busy machine or CI runner can take well over 30 s for this walk.
  test.slow();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();

  // First visit: the how-to-play card, then it is remembered.
  await page.getByRole('button', { name: 'Let’s dream' }).click();
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeHidden();

  // Story asks for a difficulty first: pick Beginner.
  await page.getByRole('button', { name: /^Play/ }).click();
  await page.getByRole('dialog', { name: 'Choose your difficulty' }).getByRole('button', { name: /^Beginner/ }).click();
  await expect(page.getByText('Wake Up, Mira')).toBeVisible();

  // Lumi's hint comes from the solver.
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText(/dream states/)).toBeVisible();

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeHidden();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Back to lobby' }).click();

  // Human vs AI: Echo answers the player's move.
  await page.getByRole('button', { name: /Duel vs Echo/ }).click();
  await page.getByRole('button', { name: /^Play/ }).click();
  await expect(page.getByText(/Your turn/)).toBeVisible();

  expect(errors).toEqual([]);
});
