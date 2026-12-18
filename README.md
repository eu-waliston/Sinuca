# SINUCA | Table Club 🎱

Experiência de sinuca em navegador com Canvas 2D, mesa premium e simulação física modular.

## Executar localmente
```bash
npm run check
npm test
python3 -m http.server 8000
``
Abra http://localhost:8000.

## Jogabilidade
- Tela inicial com seleção de modalidade e adversário antes de entrar na mesa.
- Treino, 8-Ball e 9-Ball; IA em três níveis e dois jogadores locais.
- Taco redesenhado com madeira, ponteira, anéis metálicos e acabamento premium.
- Controle por mouse, toque e teclado, com ajuste de força e spin.

## Engenharia
- Física com colisões por impulso, correção de sobreposição, atrito e substeps adaptativos.
- Tratamento de caçapas antes de colisões com as bordas para reduzir falsos rebotes.
- IA com cálculo de bola fantasma, escolha de caçapa, verificação de obstáculos e tacada segura alternativa.
- Ciclo de tacada explícito para que tacadas sem contato também terminem e liberem o turno.
- Renderização Canvas com contexto opaco para reduzir custo de composição.
- Estatísticas persistidas localmente no navegador.

## Estrutura
- `src/entities`: bolas e racks.
- `src/physics`: simulação e colisões.
- `src/render`: mesa, bolas e taco.
- `src/input`: mouse, toque e teclado.
- `src/modes`: regras e resultados.
- `src/ai`: planejamento heurístico de tacadas.
- `src/services`: estatísticas locais.

## Limitações conhecidas
A IA é heurística e não substitui um motor de busca profunda. As regras de 8-Ball e 9-Ball ainda não cobrem todas as variantes oficiais. O multiplayer é local (hot-seat), não online. A precisão física deve continuar sendo avaliada em partidas reais e em diferentes navegadores.

Projeto desenvolvido por [Waliston Eurípedes](https://github.com/eu-waliston).
