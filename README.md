# SINUCA | Table Club 🎱

Experiência de sinuca em navegador com Canvas 2D, mesa premium e simulação física modular.

## Executar localmente

```bash
npm run check
npm test
python3 -m http.server 8000
```

Abra http://localhost:8000.

## Jogabilidade

- Treino, 8-Ball e 9-Ball.
- IA em três níveis e dois jogadores locais (hot-seat).
- Controle de mira, força e efeito da bola branca.
- Linha de trajetória e histórico visual de bolas encaçapadas.
- Estatísticas locais persistidas no navegador.

## Engenharia

- Simulação em passo fixo com substeps adaptativos.
- Resolução iterativa de colisões e correção simétrica de sobreposição.
- Atrito de rolamento/deslizamento, desaceleração e spin lateral/top/back.
- Rebotes com amortecimento e resposta de efeito nas tabelas.
- IA heurística com bola fantasma, verificação de obstáculos, avaliação de posição e tacada segura.
- Renderização Canvas com contexto opaco.
- Testes automatizados para regras, colisões, spin e limites da mesa.

## Estrutura

- `src/entities`: bolas e racks.
- `src/physics`: simulação e colisões.
- `src/render`: mesa, bolas e taco.
- `src/input`: mouse, toque e teclado.
- `src/modes`: regras e resultados.
- `src/ai`: planejamento heurístico de tacadas.
- `src/services`: estatísticas locais.
- `tests`: testes de regras e física.

## Limitações e próximos componentes

O multiplayer disponível atualmente é local (hot-seat). Partidas online, salas privadas, convites por link e ranking global exigem um serviço de partidas com sincronização autoritativa e persistência remota; não são simulados pelo cliente local. Torneios e histórico entre dispositivos também dependem de uma camada persistente de perfil/partidas. As regras de 8-Ball e 9-Ball ainda não cobrem todas as variantes oficiais.

A IA é heurística, não um motor de busca profunda. A física deve continuar sendo validada em partidas reais e em diferentes navegadores.

Projeto desenvolvido por [Waliston Eurípedes](https://github.com/eu-waliston).
