const { chromium } = require('playwright');

(async () => {
  console.log("Launching browser...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Capture console logs and page errors from the browser
  page.on('console', msg => {
    console.log(`[BROWSER CONSOLE] ${msg.type().toUpperCase()}: ${msg.text()}`);
  });
  page.on('pageerror', err => {
    console.log(`[BROWSER ERROR] ${err.stack || err.message}`);
  });
  page.on('requestfailed', req => {
    console.log(`[BROWSER REQUEST FAILED] ${req.url()} - ${req.failure().errorText}`);
  });

  console.log("Navigating to BrowsePage...");
  try {
    await page.goto('http://localhost:5174/', { waitUntil: 'networkidle' });
  } catch (e) {
    console.log("Failed to navigate to port 5174, trying 5173...");
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  }

  // Take a screenshot of the homepage
  await page.screenshot({ path: 'homepage.png' });
  console.log("Homepage screenshot saved to homepage.png");

  // Wait for the video grid and click on the first video card
  console.log("Waiting for video cards...");
  await page.waitForSelector('button.group');
  
  const videoCards = await page.$$('button.group');
  console.log(`Found ${videoCards.length} video cards on page.`);

  if (videoCards.length > 0) {
    console.log("Clicking on the first video card...");
    await videoCards[0].click();
    
    console.log("Waiting for video player...");
    await page.waitForSelector('video');
    
    // Wait for HLS.js to load the manifest and start playing
    console.log("Waiting 8s for playback to start...");
    await page.waitForTimeout(8000);
    
    await page.screenshot({ path: 'player-start.png' });
    console.log("Player start screenshot saved to player-start.png");

    const video = await page.$('video');
    
    // Check current time before seek
    const timeBefore = await page.evaluate(v => v.currentTime, video);
    console.log(`Playback time before seek: ${timeBefore}s`);
    
    // Seek to 15 seconds
    console.log("Seeking to 15.0 seconds...");
    await page.evaluate(v => {
      v.currentTime = 15.0;
    }, video);
    
    // Wait for the player to seek and buffer
    console.log("Waiting 5s for seek buffer...");
    await page.waitForTimeout(5000);
    
    const timeAfter = await page.evaluate(v => v.currentTime, video);
    console.log(`Playback time after seek: ${timeAfter}s`);

    await page.screenshot({ path: 'player-after-seek.png' });
    console.log("Player after seek screenshot saved to player-after-seek.png");

    if (timeAfter >= 14.0 && timeAfter < 25.0) {
      console.log("SUCCESS: Video successfully seeked to 15.0 seconds!");
    } else {
      console.log(`FAILURE: Seeking failed. Video time reset to: ${timeAfter}s`);
    }
  } else {
    console.log("No video cards found!");
  }

  await browser.close();
})();
