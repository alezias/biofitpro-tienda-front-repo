// The main links of the header and the menu button switch at the width the menu fits (linkWidthOf). With the
// shipped menu that is the nav breakpoint, 821 px: the links show from 821 px, and below it the menu button
// opens the drawer in their place. Both sides of the edge are checked.
import { expect, test } from './support/fixtures';

test('the main links show from 821 px, and the menu button takes their place below it', async ({
  page,
}) => {
  await page.goto('/');
  const links = page.locator('#site-header nav');
  const menuButton = page.locator('#nav-button');

  await page.setViewportSize({ width: 821, height: 900 });
  await expect(links).toBeVisible();
  await expect(menuButton).toBeHidden();

  await page.setViewportSize({ width: 820, height: 900 });
  await expect(links).toBeHidden();
  await expect(menuButton).toBeVisible();
});
