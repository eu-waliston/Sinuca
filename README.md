# SINUCA | Table Club 🎱

Experiência de sinuca em navegador com Canvas 2D, simulação física modular, partidas online e ambientação de rock bar. O salão The Riff Room combina mesa em veludo rubi, madeira escura, luzes neon e rádio rock instrumental.

## Executar localmente

Requisitos: Node.js 22 ou superior.

```bash
npm run check
npm test
npm start
```

Abra http://localhost:3000. O servidor entrega a interface e as rotas de jogo no mesmo endereço. Não use apenas `python -m http.server` para testar multiplayer: esse servidor simples não implementa a API online.

### Docker

```bash
docker compose up --build -d
docker compose logs -f sinuca
```

A persistência do histórico de partidas usa o volume `sinuca_data`, montado em `/app/data`.

## Jogabilidade

- Treino livre, 8-Ball e 9-Ball.
- IA em três níveis e torneio melhor de três contra a IA avançada.
- Dois jogadores locais (hot-seat).
- Salas online privadas para dois jogadores, com código e link de convite.
- Turnos, tacadas e simulação física controlados pelo servidor.
- Mira, força, spin, trajetória prevista, feedback sonoro e partículas de impacto.\n- Rádio rock instrumental procedural, ativado pelo jogador e sintetizado localmente com Web Audio API.
- Histórico visual de bolas encaçapadas, estatísticas e últimas partidas no navegador.
- Histórico de partidas online e placar mantidos pelo servidor.

## Multiplayer online

O servidor Node expõe:

- `POST /api/rooms`: cria uma sala e devolve código e credencial do primeiro jogador.
- `POST /api/rooms/:code/join`: permite a entrada de um segundo jogador.
- `GET /api/rooms/:code/events?playerId=...`: transmite estados por Server-Sent Events.
- `POST /api/rooms/:code/action`: valida o turno e recebe ângulo, força e efeito da tacada.
- `GET /api/leaderboard`: consulta o placar e as partidas recentes.
- `GET /api/health`: health check.

Para jogar pela internet, publique o contêiner em um host que execute Node.js e exponha a porta 3000 por HTTPS. O mesmo host deve servir o frontend e a API, ou um proxy reverso deve encaminhar `/api` sem buffering e permitir conexões SSE longas. O compose usa volume persistente para o histórico.

**Limites atuais do multiplayer:** as salas ativas ficam em memória e são perdidas quando o processo reinicia. O histórico é um arquivo JSON local do servidor. O placar usa nomes informados pelos jogadores, sem contas autenticadas, então é um placar recreativo do servidor, não um ranking competitivo verificado. A implantação usa uma instância única; escalar horizontalmente exige estado compartilhado, coordenação de partidas e armazenamento transacional.

## Engenharia

- Simulação em passo fixo com subdivisão temporal adaptativa por velocidade.
- Resolução iterativa de colisões, correção de sobreposição e testes para impactos rápidos.
- Atrito de rolamento/deslizamento, desaceleração, spin lateral/top/back e rebotes amortecidos.
- IA heurística com bola fantasma, verificação de obstáculos, avaliação de posicionamento e tacada segura.
- Servidor online autoritativo: os clientes não enviam a posição das bolas nem decidem o resultado da partida.
- Renderização Canvas com efeitos opcionais e suporte a movimento reduzido.
- Testes automatizados de física, regras, persistência local e rotas do servidor.

## Direção visual e áudio\n\n- Tema The Riff Room: paleta carvão, bordô, madeira escura, cobre e neon vermelho.\n- A mesa usa feltro rubi e acabamento escuro; o cenário externo usa textura de piso de madeira.\n- O taco tenta carregar a referência visual pública do Rawpixel e usa um desenho vetorial local como fallback offline.\n- A rádio rock é uma composição instrumental procedural original em `src/services/RockRadio.js`; a reprodução só começa após interação do jogador, respeitando as restrições de autoplay do navegador.\n- Referências e licenças: `assets/ASSET_CREDITS.md`.\n\n## Estrutura

- `src/entities`: bolas e racks.
- `src/physics`: simulação e colisões.
- `src/render`: mesa, bolas, taco e efeitos visuais.
- `src/input`: mouse, toque e teclado.
- `src/modes`: regras e resultados.
- `src/ai`: planejamento heurístico de tacadas.
- `src/services`: estatísticas e cliente online.
- `server`: servidor autoritativo, salas e placar online.
- `tests`: testes de regras, física, estatísticas e API.

## Observações sobre as regras

As regras implementadas seguem um conjunto simplificado de 8-Ball e 9-Ball e não contemplam todas as variantes oficiais, regras de torneio, faltas acumuladas, reposicionamento livre completo da branca ou chamada obrigatória de caçapas. A IA é heurística, não um motor de busca profunda. Física e experiência devem continuar sendo observadas em partidas reais e em diferentes dispositivos.

Projeto desenvolvido por [Waliston Eurípedes](https://github.com/eu-waliston).
