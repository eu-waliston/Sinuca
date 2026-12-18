# SINUCA | Table Club 🎱

Jogo de sinuca para navegador com identidade visual premium, Canvas 2D, física modular e controles por mouse, toque e teclado.

## Executar
```bash
npm test
npm run check
python3 -m http.server 8000
``
Abra http://localhost:8000.

## Arquitetura
- `src/entities`: bolas e montagem de racks.
- `src/physics`: integração, atrito, spin, colisões e caçapas.
- `src/render`: mesa, iluminação, materiais, bolas e mira.
- `src/input`: Pointer Events e teclado.
- `src/modes`: avaliação das regras e estados de jogo.
- `src/ai`: seleção heurística de tacadas por dificuldade.
- `src/services`: persistência local de estatísticas.
- `src/config.js`: dimensões e parâmetros físicos.

## Recursos desta entrega
- Mesa premium em perspectiva 2D, madeira, feltro esmeralda, caçapas e iluminação.
- HUD, pausa, reinício, configuração de modalidade, adversário e acessibilidade básica.
- Treino, racks 8-Ball e 9-Ball, avaliação inicial de regras e IA heurística em três níveis.
- Dois jogadores locais (hot-seat), estatísticas persistidas no navegador, efeitos sonoros e controle de spin.
- Testes automatizados de configuração, rack, física e regras.

## Escopo e limitações conhecidas
- 8-Ball e 9-Ball possuem validação inicial de tacadas e condições de vitória; ainda não equivalem a um árbitro oficial completo para todas as variantes de regras (break, faltas específicas, ball-in-hand, chamadas e combinações).
- O modo local alterna jogadores no mesmo dispositivo. Multiplayer online com sincronização autoritativa, matchmaking e servidor de partidas não faz parte desta entrega.
- Snooker, replay determinístico, treino guiado, temas customizáveis e integração de publicação permanecem como evolução futura.
- A IA usa heurística geométrica de alvo/caçapa, não busca profunda nem simulação de múltiplas tacadas.

Projeto desenvolvido por [Waliston Eurípedes](https://github.com/eu-waliston).
