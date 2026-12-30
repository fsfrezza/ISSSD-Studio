# Validação das competições — 30/12/2026

## Copa do Mundo

Com a base Deluxe USA e o projeto local de 30/12, Snes9x percorreu o
fluxo nativo com 8 grupos de 4 equipes, três jogos do grupo do jogador,
16 classificados e as quatro fases eliminatórias. A tabela nativa de
vencedores passou por 8, 4, 2 e 1 equipes, armazenou o campeão e encerrou
a competição. Também foram exercitados a eliminação e o salvamento e
retorno por bateria após uma rodada dos grupos e após as oitavas.
Os resultados e o relógio das partidas foram acelerados pelo diagnóstico,
sem introduzir atalhos de jogo no Editor ou na ROM final.

## Apresentações

* A velocidade do deslocamento da celebração é editável: original,
  2x e 4x. As duas alternativas mantêm a sequência e os destinos nativos;
  foram testadas até a saída da Copa. A alteração é da rotina nativa
  compartilhada, não uma nova animação nem uma nova tela de competição.
* A pausa final continua independente e os valores permanecem no projeto
  e no módulo da apresentação. Nenhuma alteração se aplica quando a
  competição não está configurada para compilação.
* As prévias esquemáticas da derrota e da emissão de senha agora usam
  dimensões e posições medidas nos quadros do emulador e a fonte nativa
  lida da ROM fornecida, quando disponível. A celebração também tem uma
  referência geométrica mais próxima de sua sequência. As imagens reais
  e o código da senha continuam sendo gerados pelo jogo; os desenhos do
  Editor não são capturas integrais.

## Regressões

A suíte completa teve 725 testes, 697 aprovados, zero falhas e 28
ignorados por condições/dependências. A restauração explícita dos textos
originais de cenários não remove mais o número nativo de seu cabeçalho.
O teste de faixa de escala do menu agora rejeita 161, fora dos limites
atuais. A cobertura mockada da interface acompanha o DOM e os
comportamentos atuais, incluindo abrir ROM, salvar e restaurar projeto,
gerar bytes da ROM em teste e preservar os dados de apresentação; não
equivale a uma sessão de navegador real.

## Auditoria de transições

O utilitário `scripts/diagnostics/competition_screen_probe.py` aceita
`--audit-transitions` e grava `transition-audit.json`, além do manifesto
de capturas. O relatório registra a quantidade de quadros recebidos,
mudanças de estado conhecido e recorrências de um quadro estável da
tela anterior depois que a nova tela estabiliza. Quadros pretos e
estados não identificados não são considerados prova de recorrência.

| Rota | Quadros | Transições conhecidas | Recorrências exatas |
|---|---:|---:|---:|
| Copa, campanha vencedora | 45424 | 31 | 0 |
| Copa, campanha eliminada | 26176 | 18 | 0 |
| Celebração, deslocamento 2x | 44680 | 31 | 0 |
| Celebração, deslocamento 4x | 44680 | 31 | 0 |
| Liga Mundial, primeira rodada | 7428 | 8 | 0 |
| Liga Mundial, rodada 53 e saída | 7112 | 4 | 0 |

A Liga foi exercitada com o calendário de 54 equipes em turno único.
O diagnóstico posiciona o campeonato na rodada de interesse, sem
simular todas as 53 partidas em sequência.

A detecção é intencionalmente conservadora: não comprova ausência de
arte antiga parcial, mudanças de paleta que não reproduzem o quadro
inteiro ou rotas não visitadas. Não substitui a inspeção de cada menu
e cada alternativa visual do Editor. O teste anterior de cor de fundo
durante o fade do menu de consulta continua disponível separadamente.

Pendências: novas geometrias reais do chaveamento (além de temas),
outras modalidades de animação, reconstrução fiel das prévias a partir
dos recursos lidos da ROM e auditoria de todas as rotas dos demais modos.
