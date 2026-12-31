# Deluxe | Capacidade de nomes e seleção de comentários

Pesquisa isolada. Todos os programas de teste rodam sobre cópias em memória. Não há patch distribuível, interface nova ou gravação em saves reais.

## 36 seleções, 20 jogadores cada

Execute node scripts/fe-name-capacity.mjs com o ambiente de fe-testes.md. O teste usa o codec de plus-player-name.mjs. Em cada configuração, um programa temporário no vetor de reset do Deluxe USA copia dados de teste de WRAM para SRAM usando o processador emulado. O processo seguinte restaura o conteúdo útil da SRAM por pipe e a CPU o compara à referência. O teste cobre 720 registros. O programa de partida normal não foi adaptado.

| Caracteres | Formato | Dados | SRAM | Livre após reservar 256 bytes no início |
|---|---|---:|---:|---:|
| 10 | byte nativo | 7200 | 8192 | 736 |
| 12 | byte nativo | 8640 | 16384 | 7488 |
| 12 | ordinal de 7 bits | 7560 | 8192 | 376 |

Os três testes passaram no Snes9x. A versão compacta usa os 73 símbolos reconhecidos em ordem crescente de byte. Dois nomes ocupam 21 bytes, uma equipe ocupa 210. A codificação e decodificação foram testadas em JavaScript. O console emulado apenas transporta e compara os blocos. Seria preciso fixar a tabela de símbolos por versão e preservar os bits vizinhos nas edições individuais. As reservas são hipóteses de layout. Não há dados de torneios nesses testes.

Recomendação para as 36 seleções originais — 12 caracteres nativos com 16 KiB. Armazenar todos os nomes em sequência a partir de 0100 e usar 0100 + (20 × seleção + jogador) × 12. Isso dispensa a alocação limitada a 20 equipes do título japonês. Usar os oito bytes atuais como origem para inicialização com espaços. Não há garantia de suporte a caracteres novos ou compatibilidade com outros mapeadores.

### Limites de execução

* Em PC 004F3C e 004F5F, a versão americana copia 160 bytes por lado para $7E:D478 e $7E:D518. As áreas são contíguas. Aumentar a primeira cópia diretamente sobrescreveria 40 ou 80 bytes do segundo elenco.
* PC 121CC7 consulta a tabela de ponteiros e copia quatro palavras. Aumentar só o tamanho da SRAM não altera esse leitor.
* deluxe-structure.mjs calcula endereços com passo 160 e 8, inclusive para elencos expandidos. O codec fixo rejeita tamanhos diferentes de oito. Preservar esse caminho para projetos existentes.
* Antes de integrar, mapear o espaço de trabalho, adaptar a leitura de cada tela e verificar nomes largos em escalação, parâmetros, substituições, HUD e placar. Uma opção é manter a forma curta nas telas estreitas. A escolha de exibição continua em aberto.

## Gatilhos de comentários

Execute python -B scripts/fe_pad.py jp goals. A rotina $86:EB16 é a original. O vetor de reset temporário injeta entradas controladas, chama a rotina e registra a fila. Os 294 casos em fe-goal-tests.csv incluem 28 variantes de resposta, 256 combinações de sete bits de $19D0 e paridade de $003A, sete alternâncias e três bloqueios. O teste confere as respostas contra as tabelas e o modelo de prioridade. Os zeros são pausas.

| Prioridade | Condição | Contador | Primeira resposta |
|---|---|---|---|
| 1 | $0488 com bit 0002 | 3FEA | 80 |
| 2 | $19D0 com 8000 | 3FE8 | 72 |
| 3 | 4800 com pelo menos um bit ativo | 3FF2 se 0800 e paridade par, senão 3FEC | 555 ou 73 |
| 4 | 2000 | 3FEE | 102 |
| 5 | 1000 | 3FF0 | 90 |
| 6 | 0400 e paridade ímpar | 3FF4 | 59 |
| padrão | demais ou alternância desativada | 3FE6 | 102 e 105 |

Cada caminho especial inverte seu bit em $17B2. Se o resultado desse bit for zero, a resposta vem do grupo padrão. O bit 0200 de $19D0 troca a pergunta de 373 e 259 para 248 e 260. Com $0488 bit 0002 e sem 0200 a pergunta usa 1. A rotina limpa os bits altos de $19D0 ao sair.

O bit 0002 de $12F6 pula o diálogo antes da seleção. Bloquear em $1E56 ou $17C4 evita inserir os áudios, mas a alternância ainda muda. Para deixar os comentários opcionais no Deluxe, preferir condicionar a chamada do diálogo e manter a limpeza de estado. Não alterar globalmente os bloqueios da fila.

### Origem dos sinais e limites da evidência

Em tracegoals, uma sonda anterior à pergunta registrou no primeiro gol do quadro 12515 os valores $19D0=0400, $0488=0000, $003A=2DFB, $17B2=0000 e $12F6=0040. A fila terminou em 373, pausa, 259, pausa, 59, pausa. A partida instrumentada divergiu depois do primeiro gol. A segunda escolha de 90 consta no teste original e foi reproduzida com 1000 em teste controlado. Não foi possível ler diretamente a máscara do segundo gol original.

O caminho em PC 01EDED chama 01EDFC, que percorre até onze estruturas com passo 0100 e testa duas faixas de coordenadas. Sem encontrar um registro elegível dentro das duas faixas, grava 0400. Isso é consistente com o tema jogador livre. PC 01F10E testa $12F4 igual a 0019 e compara o registrador D transferido para A com $19B8 para selecionar 1000 ou 0200. PC 02FD84 e PC 02F464 armam 4000 e 0800. Os significados exatos de todos esses estados de jogo ainda exigem correlação com lances reais. Os testes de prioridade não cobrem todas as falas fora de gols.
