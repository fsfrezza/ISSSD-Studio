# Capturas nativas, geometrias e transições — 30/12/2026

## Como usar a captura real

O Editor continua com a prévia editável instantânea. Nas páginas de
chaveamento, vitória, derrota, senha e menu de consulta há agora
**Capturar no SNES**. A captura compila o projeto atual com o fluxo
normal de exportação, remove apenas o cabeçalho de copiador (quando
presente), envia os 4 MiB ao servidor local e executa a ROM em memória.
Nenhuma ROM, arte ou save de diagnóstico é gravado pelo serviço.
A partida de exemplo e o código de senha são diagnósticos, não dados
de uma partida do usuário. A prévia de vitória apresenta os quadros
capturados em sequência a quatro amostras por segundo.

Requisitos: Python 3 e Snes9x libretro instalado localmente
(arquitetura compatível com a do Python). No Windows, por exemplo:

```powershell
$env:ISSSD_SNES_CORE = "C:\caminho\para\snes9x_libretro.dll"
# Opcional, caso python não esteja no PATH:
# $env:ISSSD_PYTHON = "C:\caminho\para\python.exe"
npm run serve:deluxe
```

No Linux use o caminho do arquivo `snes9x_libretro.so`, e no macOS
o arquivo de biblioteca equivalente. O serviço escuta apenas no endereço
local do Editor, rejeita origens estrangeiras, limita o tamanho da ROM
e permite uma captura por vez. Não usa serviço externo. Sem núcleo
configurado, a prévia editável continua funcionando.

A rota automatizada exige uma Copa expandida configurada; a navegação
foi validada com o projeto de 30/12, mas layouts e opções que alterem o
fluxo inicial podem impedir a captura. O erro é informado e a prévia
editável permanece. Não é um renderer universal de todos os modos de jogo.
No chaveamento, a fase é selecionável; a posição da metade exibida na
captura é aquela escolhida pelo próprio jogo, não a metade ilustrativa.
O modo de atualização automática é opcional: aguarda mudanças e
recompila/captura novamente. Não mantém um quadro antigo como se fosse
a nova configuração.

## Chaveamento

Novas geometrias independentes da paleta: cartões com cantos arredondados
e cartões com linha inferior. O compilador altera os quatro tiles
nativos da moldura (35–38) por DMA antes do fade, preservando os tiles
de conexões, os objetos de bandeiras, nomes e troféu, os classificados,
o scroll e a lógica de navegação. O estilo original restaura os tiles
originais. As capturas reais confirmaram as duas formas e a Copa
foi percorrida até a final com cada geometria.

A disposição das posições dos confrontos permanece nativa. Árvores
verticais ou simétricas de novo desenho e reposicionamento de todos os
confrontos não estão implementados; não são oferecidos como opções
de aplicação na ROM.

## Celebrações

Além do deslocamento original, 2× e 4×, o Editor oferece:
- Corte direto: um passo de 128 pixels termina o deslocamento sem a
  sucessão de posições intermediárias.
- Movimento em etapas: passos de oito pixels com intervalo de 24
  quadros, em vez de um pixel a cada três quadros.

As duas opções chegaram ao menu pós-final e saíram corretamente da
competição no Snes9x. Não substituem as demais fases da animação nativa.
A rotina é compartilhada com outros usos da celebração; não foi
certificada em todas essas situações.

## Revisão de transições

Com a ROM compilada do projeto de 30/12:

| Rota | Quadros recebidos | Transições identificadas | Recorrências exatas | Candidatos parciais |
|---|---:|---:|---:|---:|
| Jogatina | 2104 | 7 | 0 | 0 |
| Cenários | 1072 | 1 | 0 | 0 |
| Pênaltis | 1588 | 4 | 0 | 0 |
| Treinos | 1612 | 5 | 0 | 0 |
| Opções | 1300 | 1 | 0 | 0 |
| Total | 7676 | 18 | 0 | 0 |

`scripts/diagnostics/game_modes_probe.py` observa as transições de
estados conhecidos e testa se blocos de 16x16 pixels distintos entre
quadros estáveis voltam a coincidir com a tela anterior (limiar de
oito blocos e 25% das diferenças). Isso é uma triagem de candidato,
não uma garantia contra todo tipo de quadro incorreto. Telas não
identificadas e rotas não percorridas ainda exigem validação,
especialmente menus internos de opções e variações de treino.

A Copa com cada geometria registrou 42792 quadros e 31 transições sem
recorrência exata. A celebração com corte direto registrou 43960 quadros
e 31 transições, e a modalidade em etapas 44456 quadros e 31 transições,
também sem recorrência exata.

## Testes

Suíte Node: 730 testes, 702 aprovados, zero falhas, 28 ignorados por
condições ou dependências. A interface foi exercitada por testes com
DOM simulado; o endpoint real foi testado localmente com o núcleo
Snes9x e a ROM do projeto. A captura foi verificada para senha,
derrota, vitória, menu de consulta e chaveamento, inclusive a fase
final. Os testes Python de codificação PNG e detecção de recorrência
incluem também um caso sintético de imagem antiga parcial.
