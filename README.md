
# 🎮 RummiPlay — Família

> Jogo multiplayer online estilo Rummikub, feito para reunir a família em qualquer lugar do mundo.

![PWA](https://img.shields.io/badge/PWA-Instalável-0a0e1a?style=for-the-badge&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Realtime-orange?style=for-the-badge&logo=firebase&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-yellow?style=for-the-badge&logo=javascript&logoColor=black)
![WebRTC](https://img.shields.io/badge/WebRTC-Câmera%20e%20Voz-blue?style=for-the-badge&logoColor=white)

---

## 🌟 Sobre o Projeto

O **RummiPlay** é um jogo multiplayer online inspirado no clássico Rummikub, desenvolvido para ser jogado em família, de qualquer lugar, em qualquer dispositivo. Sem precisar instalar nada — basta abrir o link no navegador e jogar!

---

## ✨ Funcionalidades Completas

### 🎯 Jogo
- ♟️ Regras oficiais do Rummikub
- 🃏 104 peças + 2 Jokers
- 🎨 4 cores: Vermelho, Amarelo, Preto e Azul
- ⚡ Primeira jogada: mínimo 30 pontos
- ⏱️ Cronômetro de 90 segundos por turno
- 🔄 Drag & Drop no desktop
- 👆 Touch completo no celular e tablet
- ↩️ Desfazer jogada a qualquer momento
- 🔀 Reorganizar peças na mão

### 🏆 Modo Eliminação com 4 Jogadores
- Quem zerar as peças primeiro conquista o **🥇 Ouro**
- Segundo a zerar conquista a **🥈 Prata**
- Terceiro conquista o **🥉 Bronze**
- O último que sobrar com peças perde
- Ao zerar, aparece **celebração em tela cheia** para todos:
  - Troféu animado em formato de peça do Rummikub
  - Foto ou avatar do vencedor em destaque
  - Nome e posição conquistada
  - Todos os jogadores veem a celebração de cada um!
- O jogador que terminou **aguarda** e pode **ver a mão de todos** os que ainda estão jogando

### 👁️ Modo Espectador
- Ao zerar as peças, o jogador vira espectador
- Consegue **ver as peças de todos** os outros jogadores em tempo real
- Pode torcer e acompanhar o restante da partida

### 🏅 Ranking com Pontuação
- 🥇 1º lugar = **3 pontos**
- 🥈 2º lugar = **2 pontos**
- 🥉 3º lugar = **1 ponto**
- 😅 Último = **0 pontos**
- Ranking permanente salvo no Firebase
- Exibe pontos totais, vitórias, pratas e bronzes acumulados

### 🌐 Hall da Fama Público
- Página de ranking acessível por link direto
- Qualquer pessoa da família pode ver sem precisar estar logada
- Link compartilhável: `seusite.com?ranking=1`
- Atualizado em tempo real

### 👥 Multiplayer
- 🏠 Salas com código de 6 letras
- 🔒 Senha opcional na sala
- 🙈 Código visível só para o host — ele decide quando compartilhar
- 👑 Até 4 jogadores simultâneos
- 🔥 Sincronização em tempo real via Firebase
- 🚪 Se alguém sair durante o jogo, o último que ficar vence
- ⏭️ Turno avança automaticamente pulando jogadores desconectados
- 🗑️ Host pode excluir a sala

### 📹 Câmera e Voz
- 📸 Câmera de todos os jogadores simultânea via WebRTC
- 🔊 Áudio com cancelamento avançado de eco
- 🔈 Saída pelo alto-falante no celular (sem precisar de fone)
- 🎤 Botão para ligar/desligar microfone
- 📷 Botão para ligar/desligar câmera
- 👁️ Botão para ocultar painel de vídeos

### 💬 Social
- 💬 Chat em tempo real
- 📸 Envio de fotos no chat (redimensionamento automático)
- 😂 Reações com emojis voando na tela
- 💢 Provocações para os adversários
- 🎊 Confetes ao vencer
- 🔔 Sons: sua vez, jogar peça, vencer

### 👤 Perfil
- 😊 25 avatares animados com CSS
- ⚡ 4 poderes visuais: Fogo 🔥, Gelo ❄️, Raio ⚡, Estrela ⭐
- 📸 Foto de perfil personalizada
- ✏️ Editar perfil a qualquer momento
- 🖼️ Foto da sala ao criar

### 📱 PWA — Instale como App
- 📲 Instalável no Android via Chrome
- 🍎 Instalável no iPhone via Safari
- 💻 Instalável no PC via Chrome ou Edge
- Aparece na tela inicial como app nativo!

---

## 📋 Regras do Jogo

### Grupo válido
Mesmo número, cores **todas diferentes**, mínimo 3 e máximo 4 peças.
> Exemplo: 7🔴 + 7🟡 + 7⬛ ✅

### Sequência válida
Mesma cor, números consecutivos, mínimo 3 peças.
> Exemplo: 5🔵 + 6🔵 + 7🔵 ✅

### Joker ★
Substitui qualquer peça em grupo ou sequência.

### Primeira jogada
As peças colocadas na mesa devem somar **30 pontos ou mais**.

---

## 🛠️ Tecnologias

| Tecnologia | Uso |
|---|---|
| HTML5 / CSS3 / JavaScript | Frontend completo sem frameworks |
| Firebase Realtime Database | Sincronização multiplayer em tempo real |
| Firebase Authentication | Login e contas dos jogadores |
| WebRTC | Câmera e voz peer-to-peer entre jogadores |
| Canvas API | Redimensionamento automático de fotos |
| Web Audio API | Sons do jogo |
| PWA (Service Worker + Manifest) | Instalação como app nativo |

---

## 📁 Estrutura do Projeto

```
RummiPlay/
  ├── index.html        # Estrutura HTML completa
  ├── game.js           # Lógica do jogo (~1500 linhas)
  ├── style.css         # Estilos, animações e responsividade
  ├── manifest.json     # Configuração PWA
  ├── sw.js             # Service Worker (cache offline)
  ├── icon-192.png      # Ícone do app (192x192)
  ├── icon-512.png      # Ícone do app (512x512)
  └── README.md         # Documentação
```

---

## 🚀 Como Jogar

1. Acesse o link do jogo
2. Crie uma conta ou jogue como convidado
3. Crie uma sala ou entre com o código de um amigo
4. Ligue a câmera para ver e ouvir todos 📹
5. Arraste as peças da sua mão para a mesa
6. Forme grupos ou sequências válidas
7. Clique em **Finalizar** para confirmar a jogada
8. Primeiro a zerar conquista o ouro! 🥇

---

## 📲 Instalar como App

**Android (Chrome):**
Abra o link → banner "Adicionar à tela inicial" → Instalar

**iPhone (Safari):**
Abra o link → botão compartilhar ⬆️ → "Adicionar à Tela de Início"

**PC (Chrome ou Edge):**
Abra o link → ícone ➕ na barra de endereço → Instalar

---

## 🔧 Rodar Localmente

```bash
# Clone o repositório
git clone https://github.com/Carloscs10/rummiplay.git

# Abra no VS Code e use o Live Server
# Ou abra o index.html direto no Chrome
```

> ⚠️ Câmera, áudio e PWA funcionam melhor com HTTPS (Cloudflare ou Netlify)

---

## 🌐 Deploy

Publicado via **Cloudflare Pages** com HTTPS automático e CDN global.

---

## 👨‍💻 Desenvolvido por

**Carlos** — com muito carinho para reunir a família! 👨‍👩‍👧‍👦

---

<div align="center">
  <strong>🎮 Feito com ❤️ para a família</strong><br><br>
  <sub>🥇 Ouro · 🥈 Prata · 🥉 Bronze · Quem será o campeão da família?</sub>
</div>