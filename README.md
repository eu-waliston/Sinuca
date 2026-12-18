# 🎱 Bilhar & Sinuca — Spin

Jogo de sinuca para navegador desenvolvido com **HTML5, CSS3, JavaScript ES Modules e Canvas 2D**, com simulação física, efeitos de Spin e modos de treino e 8-Ball.

## Funcionalidades

- Mesa e bolas renderizadas em Canvas 2D.
- Colisões entre bolas e com as tabelas.
- Atrito de rolamento e deslizamento.
- Spin superior, inferior e lateral.
- Mira, bola fantasma, taco e indicador de força.
- Efeitos sonoros sintetizados com Web Audio API.
- Modos Treino e 8-Ball (implementação atual simplificada, ainda não representa todas as regras oficiais).
- Controles por mouse, touch e teclado.

## Executar localmente

É necessário servir os arquivos por HTTP para resolver os módulos ES.

```bash
git clone https://github.com/eu-waliston/Sinuca.git
cd Sinuca
python3 -m http.server 8000
```

Acesse http://localhost:8000.

## Controles

| Entrada | Ação |
|---|---|
| Mouse / toque | Mirar |
| Segurar e soltar | Carregar e executar tacada |
| Arrastar o controle SPIN | Aplicar efeito |
| ← / → | Ajustar a mira |
| Espaço | Carregar e executar tacada |
| ESC | Cancelar carregamento |

## Estrutura

```text
Sinuca/
├── index.html
├── package.json
├── config/GameConfig.js
├── src/
│   ├── main.js
│   ├── core/Game.js
│   └── audio/AudioManager.js
├── styles/main.css
└── tests/config.test.js
```

A inicialização, configuração e áudio estão separados em módulos. Para reduzir o risco de regressões durante a primeira migração, a física, renderização, modos e entrada continuam agrupados em `src/core/Game.js`; a extração desses sistemas segue como próxima etapa de modularização.

## Parâmetros preservados

| Parâmetro | Valor |
|---|---:|
| Mundo lógico | 900 × 450 |
| Raio das bolas | 11 |
| Passo fixo | 1/240 s |
| Elasticidade bola-bola | 0,96 |
| Elasticidade da tabela | 0,72 |
| Velocidade máxima | 1950 |
| Velocidade mínima | 320 |

## Testes

```bash
npm test
```

## Limitações conhecidas

- O modo 8-Ball atual é uma implementação inicial simplificada.
- A nova identidade visual premium e a perspectiva 2D com profundidade pertencem à próxima fase.

## Créditos

Desenvolvido por [Waliston Eurípedes](https://github.com/eu-waliston).
