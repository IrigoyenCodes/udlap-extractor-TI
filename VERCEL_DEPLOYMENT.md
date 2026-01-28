# Vercel Deployment Guide

## Current Issue: Stale Cache

Vercel is serving an old cached version of `index.html` that references `index-ysIWy_x9.js` instead of the new `index-Df-HVG36.js`.

## Solution: Force Clean Deployment

### Option 1: Redeploy from Vercel Dashboard (Recommended)

1. Go to https://vercel.com/dashboard
2. Select your project: `udlap-extractor-ti`
3. Go to **Deployments** tab
4. Click the **three dots (...)** on the latest deployment
5. Select **Redeploy**
6. ✅ Check **"Use existing Build Cache"** to **OFF** (disable cache)
7. Click **Redeploy**

### Option 2: Delete .vercel Folder and Redeploy

```bash
# Delete local Vercel cache
rm -rf .vercel

# Trigger new deployment
git commit --allow-empty -m "Force Vercel rebuild"
git push
```

### Option 3: Use Vercel CLI

```bash
# Install Vercel CLI (if not installed)
npm i -g vercel

# Deploy with no cache
vercel --prod --force
```

## Environment Variables Required

Before the app will work, add these to Vercel:

1. Go to **Settings** → **Environment Variables**
2. Add:
   - **Name**: `GEMINI_API_KEY`
   - **Value**: Your new Gemini API key
   - **Environment**: Production, Preview, Development (all)
3. Click **Save**
4. **Redeploy** after adding the variable

## Verification Steps

After redeployment:

1. Open https://udlap-extractor-ti.vercel.app
2. Open DevTools (F12) → **Network** tab
3. Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
4. Verify it loads `/assets/index-Df-HVG36.js` (not `index-ysIWy_x9.js`)
5. Check Console for no errors
6. Test uploading a PDF

## Project Configuration

- ✅ Base path: `/` (correct for Vercel)
- ✅ Output directory: `dist`
- ✅ Framework: Vite
- ✅ Serverless function: `api/gemini.js`
- ✅ `.gitignore`: Excludes `dist/` (correct)

## Common Issues

### Issue: 404 for JavaScript files
**Cause**: Vercel serving old cached `index.html`  
**Fix**: Force clean redeploy (see Option 1 above)

### Issue: Blank page
**Cause**: Missing `GEMINI_API_KEY` environment variable  
**Fix**: Add environment variable in Vercel dashboard

### Issue: API errors
**Cause**: Invalid or revoked API key  
**Fix**: Generate new key from https://aistudio.google.com/app/apikey

## GitHub Pages vs Vercel

This project is configured for **Vercel** (base path: `/`).

To deploy to **GitHub Pages** instead:
1. Change `vite.config.ts` base to `/udlap-extractor-TI/`
2. Run `npm run deploy`
3. ⚠️ Note: GitHub Pages exposes API keys (not secure)
