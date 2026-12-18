# 🎱 Bilhar & Sinuca — Spin

Um jogo de bilhar e sinuca desenvolvido com **HTML5, CSS3 e JavaScript puro**, com física de colisões, movimentação dinâmica das bolas, efeitos de rotação (*Spin*) e diferentes modos de jogo.

O projeto busca reproduzir a experiência de uma partida de sinuca diretamente no navegador, combinando mecânicas interativas, simulação física e uma interface visual imersiva, sem depender de engines ou bibliotecas externas.

## 🎮 Sobre o projeto

O **Bilhar & Sinuca — Spin** é um jogo web interativo no qual o jogador pode praticar tacadas ou disputar partidas no modo 8-Ball.

Um dos principais diferenciais é o sistema de Spin, que permite controlar o ponto de impacto na bola branca e alterar seu comportamento após a tacada, adicionando uma camada estratégica à experiência.

Toda a simulação acontece em um elemento HTML Canvas, com atualização física em tempo real.

## ✨ Funcionalidades

### 🕹️ Modos de jogo

- **Treino:** jogabilidade livre para praticar tacadas e explorar a física da mesa.
- **8-Ball:** modo baseado nas regras tradicionais, com bolas lisas, listradas e bola 8.
- **Nova partida:** reinicialização completa da mesa e das estatísticas.

### 🎱 Física e movimentação

- Simulação de colisões entre bolas.
- Colisões com as bordas da mesa.
- Atrito de rolamento e deslizamento.
- Conservação parcial de energia nas colisões.
- Detecção de caçapas.
- Rotação visual das bolas durante o movimento.
- Subdivisão adaptativa dos passos de simulação para maior estabilidade.

### 🌀 Sistema de Spin

O sistema de efeito permite controlar a rotação aplicada à bola branca:

| Efeito | Comportamento |
|---|---|
| Top Spin | Impulsiona a bola para frente após o contato. |
| Back Spin | Produz efeito de recuo após o contato. |
| Side Spin | Altera a trajetória da bola durante o movimento. |
| Spin neutro | Mantém a trajetória sem efeito adicional. |

O controle é realizado por meio de um seletor circular interativo posicionado na interface do jogo.

### 🎯 Sistema de mira e tacada

- Linha de mira dinâmica.
- Previsão visual do ponto de contato.
- Representação da bola fantasma.
- Taco com animação de recuo.
- Carregamento progressivo da força.
- Barra visual de potência.

### 🔊 Sistema de áudio

Efeitos sonoros sintetizados dinamicamente utilizando Web Audio API:

- Contato entre bolas.
- Colisão com as bordas.
- Queda nas caçapas.
- Impacto do taco.

Não são necessários arquivos externos de áudio.

### 📊 Interface e indicadores

- Contador de tacadas.
- Contador de bolas encaçapadas.
- Identificação do grupo de bolas no modo 8-Ball.
- Mensagens de estado e resultado.
- Indicador visual de força.
- Interface adaptada para interação com mouse e dispositivos touch.

## 🖥️ Controles

| Entrada | Ação |
|---|---|
| Mouse | Mirar na direção desejada |
| Segurar botão esquerdo | Carregar força |
| Soltar botão esquerdo | Executar tacada |
| Arrastar controle SPIN | Aplicar efeitos |
| ← / → | Ajustar direção da mira |
| Espaço | Carregar e executar tacada |
| ESC | Cancelar carregamento |

**Dispositivos móveis:** toque, arraste e solte para controlar as tacadas.

## 🛠️ Tecnologias utilizadas

| Tecnologia | Aplicação |
|---|---|
| HTML5 | Estrutura da aplicação |
| CSS3 | Interface e estilização |
| JavaScript (ES6+) | Lógica e mecânicas do jogo |
| HTML5 Canvas | Renderização gráfica |
| Web Audio API | Geração de efeitos sonoros |
| RequestAnimationFrame | Ciclo de renderização |
| Pointer/Touch Events | Interação com dispositivos |

**Dependências externas:** nenhuma.

## 🚀 Como executar

O projeto não exige instalação de dependências, compilação ou configuração de ambiente.

1. Clone o repositório:

```bash
git clone https://github.com/eu-waliston/bilhar-spin.git
```

2. Entre na pasta:

```bash
cd bilhar-spin
```

3. Abra o arquivo `index.html` diretamente no navegador.

Também é possível utilizar a extensão Live Server do VS Code para executar o projeto em um servidor local.

## 📁 Estrutura do projeto

```text
bilhar-spin/
├── index.html
└── README.md
```

A implementação atual concentra a estrutura, os estilos e a lógica do jogo em um único arquivo HTML.

## 🧠 Aspectos técnicos

O projeto utiliza um ciclo de simulação física com passo fixo de **1/240 segundo**, separado do ciclo de renderização.

Entre os principais parâmetros físicos estão:

- Atrito variável conforme a velocidade.
- Elasticidade configurável para colisões.
- Controle de velocidade mínima e máxima.
- Decaimento progressivo do Spin.
- Substeps adaptativos para movimentações rápidas.
- Separação de bolas sobrepostas durante colisões.

Essa abordagem busca proporcionar movimentos mais consistentes e uma experiência de jogo fluida.

## 🔮 Possíveis evoluções

- [ ] Sistema completo de regras e faltas do 8-Ball.
- [ ] Inteligência artificial para adversários.
- [ ] Modo multiplayer local e online.
- [ ] Histórico de partidas e estatísticas.
- [ ] Diferentes mesas e personalização visual.
- [ ] Sistema de dificuldade.
- [ ] Efeitos visuais adicionais.
- [ ] Melhorias na precisão da simulação física.

## 📄 Licença

Projeto desenvolvido para fins de estudo, experimentação e desenvolvimento de jogos web.

A licença de distribuição deverá ser definida pelo mantenedor do repositório.

---

**Desenvolvido por [Waliston Eurípedes](https://github.com/eu-waliston).**

🎱 Física, estratégia e precisão. Cada tacada faz diferença.