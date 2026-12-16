import { test, expect } from './fixtures';

test('should be possible to save app configuration', async ({ appConfigPage, page }) => {
  const saveButton = page.getByRole('button', { name: /Save configuration/i });

  // enter the required URLs, one of them with a trailing slash that must be normalized away
  await page.getByRole('textbox', { name: /OpenTwins API URL/i }).fill('http://www.my-awsome-grafana-app.com/api/v1/');
  await page.getByRole('textbox', { name: /kMLOps API URL/i }).fill('http://ml-service.com');
  await page.getByRole('textbox', { name: /Inference Pipelines API URL/i }).fill('http://inference-pipelines-service.com');

  // listen for the server response on the saved form
  const saveResponse = appConfigPage.waitForSettingsResponse();

  await saveButton.click();
  await expect(saveResponse).toBeOK();
});
