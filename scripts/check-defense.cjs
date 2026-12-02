const { chromium, expect } = require('@playwright/test');

(async () => {
  const root = process.env.SABOQCHI_TEST_URL || 'http://127.0.0.1:3080';
  const browser = await chromium.launch({channel:process.env.SABOQCHI_BROWSER || 'msedge'});
  try {
    const author = await browser.newContext({ignoreHTTPSErrors:true});
    const candidate = await author.newPage();
    await candidate.goto(root + '/laboratoriyalar/himoya/');
    const form = candidate.locator('#new-defense');
    for(const [name,value] of Object.entries({name:'Sinov himoyachi',title:'Ulanish sinovi'}))
      await form.locator('[name='+name+']').fill(value);
    await form.locator('button').click();
    await expect(candidate.locator('#viewer-label')).toHaveText('Himoyachi');
    const resume = candidate.url();
    await candidate.close();
    const reopened = await author.newPage();
    await reopened.goto(resume);
    await expect(reopened.locator('#viewer-label')).toHaveText('Himoyachi');
    await reopened.locator('[data-action=judge-invite]').click();
    await reopened.locator('#judge-invite-form [name=label]').fill('Rais');
    await reopened.locator('#judge-invite-form button').click();
    const link = await reopened.locator('#dialog-content input[readonly]').inputValue();
    await reopened.locator('#dialog-close').click();
    const judge = await browser.newPage({ignoreHTTPSErrors:true});
    await judge.goto(link);
    await judge.locator('#judge-entry [name=name]').fill('Nargiza ustoz');
    await judge.locator('#judge-entry button').click();
    await expect(reopened.locator('#stage')).toContainText('Nargiza ustoz');
    await expect(reopened.locator('#ai-judges video')).toHaveCount(0);
    await reopened.locator('[data-action=phase][data-id=questions]').click();
    await expect(reopened.locator('#ai-judges video')).toHaveCount(2);
    await expect(judge.locator('#viewer-label')).toContainText('Ustoz-hakam');
    await judge.reload();
    await expect(judge.locator('#viewer-label')).toContainText('Ustoz-hakam');
    await judge.locator('[data-action=phase][data-id=voting]').click();
    await expect(reopened.locator('#stage')).toContainText('Kutish xonasi');
    await expect(reopened.locator('#ai-judges video')).toHaveCount(0);
    for(const field of ['novelty','impact','speech'])await judge.locator('[data-star-field='+field+'][data-star-value="4"]').click();
    await judge.locator('input[value=yes]').check();
    await judge.locator('[data-form=vote] button[type=submit]').click();
    await judge.locator('[data-action=pause-vote]').click();
    await expect(reopened.locator('#stage')).toContainText('Berilgan ovozlar saqlangan');
    await judge.locator('[data-action=resume-vote]').click();
    await judge.locator('[data-action=finalize]').click();
    await judge.locator('[data-action=confirm-finalize]').click();
    await expect(reopened.locator('body')).toHaveAttribute('data-phase','result');
    await expect(reopened.locator('#ai-judges video')).toHaveCount(0);
    console.log('Himoyachining xonasi tiklandi. Hakam taklifi va sahifani yangilash tekshirildi.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
