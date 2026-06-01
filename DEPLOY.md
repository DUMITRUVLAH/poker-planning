# Deploy Guide

## 1. Supabase (baza de date + realtime)

1. Creează cont gratuit la [supabase.com](https://supabase.com)
2. New Project → alege un nume și parolă pentru DB
3. Mergi la **SQL Editor** → New Query
4. Copiază conținutul din `supabase/schema.sql` și rulează-l
5. Mergi la **Settings → API** și copiază:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 2. Vercel (hosting gratuit)

### Opțiunea A — GitHub (recomandat)

1. Pune codul pe GitHub: `git init && git add . && git commit -m "init" && git remote add origin <url> && git push`
2. Mergi la [vercel.com](https://vercel.com) → New Project → Import repo
3. La **Environment Variables** adaugă:
   ```
   NEXT_PUBLIC_SUPABASE_URL = https://xxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY = eyJ...
   ```
4. Deploy → primești un URL public (ex: `poker-planning.vercel.app`)

### Opțiunea B — Vercel CLI

```bash
npm i -g vercel
vercel
# urmează instrucțiunile, adaugă env vars când cere
```

## 3. Utilizare

- Facilitatorul creează o cameră → primește un Room Code (ex: `abc12345`)
- Membrii echipei merg la `https://your-app.vercel.app` → Join Room → introduc codul
- Sau share direct link: `https://your-app.vercel.app/room/abc12345`

## Reguli Planning Poker

1. Facilitatorul introduce titlul story-ului
2. Toți votează simultan (nimeni nu vede voturile celorlalți)
3. Facilitatorul apasă **Reveal** când toți au votat
4. Cei cu cel mai mic și cel mai mare scor explică raționamentul
5. Se revotează dacă există divergențe mari
6. **New Round** pentru următoarea story
