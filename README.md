# 1337: Hack The World

MMO 3D em **Voxel Art** de hacking urbano para **PC e Android**, com 5 distritos exploráveis, campo de visão dinâmico, alternância de câmera (**Tática**, **3ª Pessoa** e **1ª Pessoa**), 6 mini-games de invasão, reputação por chapéu, missões online cooperativas, chat em tempo real e quartos 3D personalizáveis via Firebase.

## Deploy na Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/otavio-dias-leite/1337hacktheworld)

1. Suba este projeto para o repositório `https://github.com/otavio-dias-leite/1337hacktheworld`.
2. Clique no botão **Deploy with Vercel** acima (ou importe o repositório no painel da Vercel).
3. A configuração de build (`Vite` + `dist` + rewrites SPA) já está pronta em `vercel.json`.
4. No painel do **Firebase Authentication → Settings → Authorized domains**, adicione o domínio final gerado pela Vercel (ex.: `seu-projeto.vercel.app`) para liberar o login com Google em produção.

## Desenvolvimento Local

```bash
npm install
npm run dev
```

## Build de Produção

```bash
npm run build
```
