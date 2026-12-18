# 1337: Hack The World

**1337: Hack The World** é um jogo urbano 3D em voxel art, com exploração de distritos, sistemas de vigilância fictícios, terminais de hacking, missões, progressão e recursos multiplayer conectados ao Firebase.

## Tecnologias

- React 19 + TypeScript
- Vite 8
- Three.js para renderização 3D
- Firebase Authentication e Cloud Firestore

## Requisitos

- Node.js 22.12 ou superior
- npm

## Desenvolvimento local

```bash
npm install
npm run dev
```

O Vite inicia o servidor de desenvolvimento na porta `3000`.

## Verificação e build

```bash
npm run check
```

Esse comando executa a verificação TypeScript e gera o build de produção em `dist/`.

## Publicação no GitHub Pages

O workflow em `.github/workflows/deploy.yml` verifica o projeto e publica automaticamente o conteúdo de `dist/` no GitHub Pages a cada push para `main`.

Na primeira publicação, abra **Settings → Pages → Build and deployment** e selecione **GitHub Actions** como origem.

O Vite usa automaticamente o caminho-base correto para este repositório durante o build do Pages.

Endereço esperado:

https://otavio-dias-leite.github.io/1337-hacktheworld/

## Publicação na Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/otavio-dias-leite/1337-hacktheworld)

Também é possível importar diretamente:

https://github.com/otavio-dias-leite/1337-hacktheworld

A configuração de build está em `vercel.json` (Vite, comando `npm run build` e saída `dist`).

Para login Google em produção, adicione o domínio final em **Firebase Authentication → Settings → Authorized domains** e confira a configuração OAuth do projeto.

## Scripts

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Servidor local |
| `npm run lint` | Verificação TypeScript |
| `npm run build` | Build de produção |
| `npm run preview` | Pré-visualização do build |
| `npm run check` | TypeScript + build |

## Estrutura principal

- `src/components/`: interface e overlays do jogo
- `src/game/`: engine Three.js, mundo, regras, entidades e áudio
- `src/firebase/`: autenticação e persistência online
- `firestore.rules`: regras de acesso e validação do Firestore
- `public/`: arquivos estáticos
