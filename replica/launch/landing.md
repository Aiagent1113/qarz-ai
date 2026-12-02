# Launch & Run Guide: Qarz AI

## Local Development
```bash
npm install
npx prisma generate
npx prisma db push
node prisma/seed.mjs
npm run dev
```
Open `http://localhost:3000` (Landing) or `http://localhost:3000/login` (Demo OTP: `1234`).

## Production Build
```bash
npm run build
npm run start
```
