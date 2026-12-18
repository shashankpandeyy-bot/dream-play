import { expect, test } from '@playwright/test';

test('menu → play → pause → resume → menu, with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /dream/i })).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();

  await page.getByRole('button', { name: 'Enter the dream' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  // The progress bar advances while the camera flies.
  const bar = page.getByTestId('progress');
  const before = await bar.evaluate((el) => getComputedStyle(el).transform);
  await page.waitForTimeout(1500);
  const after = await bar.evaluate((el) => getComputedStyle(el).transform);
  expect(after).not.toBe(before);

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeHidden();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Main menu' }).click();
  await expect(page.getByRole('button', { name: 'Enter the dream' })).toBeVisible();

  expect(errors).toEqual([]);
});
