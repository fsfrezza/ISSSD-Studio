# HUDs e editor de nomes · Deluxe USA

O projeto oficial permanece separado. Na pasta research, execute npm run serve:deluxe com ISSSD_DELUXE_PORT definido para uma porta livre. Abra a ROM americana original e trabalhe em uma cópia do projeto.

* Em Correções e Melhorias, o editor interno ativa 16 KiB de SRAM. Ao habilitar sem ajustes inferiores anteriores, a página HUDs recebe o estilo compacto de 12 letras e oculta a posição. Exportar um projeto antigo sem alterações mantém o original.
* Ligue o jogo segurando SELECT. L/R troca a seleção, cima e baixo escolhem o jogador e esquerda e direita movem o cursor. A e B percorrem os caracteres. Y grava um espaço. Cada mudança escreve diretamente no save. START atualiza a cópia curta e inicia a partida. Use um arquivo de save exclusivo para essa ROM.
* HUDs mantém os controles de placar e relógio. A área inferior permite configurar nomes, fonte, cor, limite e fundos. A prévia usa uma captura de partida do teste com a ROM fornecida. Os nomes e a posição simulam atacantes. O console quantiza a cor para 15 bits. As fontes compactas representam letras latinas em maiúsculas e sinais básicos. Outros sinais podem aparecer como interrogação.
* Escolha Só nome e número, Com sigla editável ou Original da ROM. As siglas usam 1 a 3 letras A–Z. O número é desenhado separadamente. O minimapa conserva sua posição. Os controles alteram a largura e visibilidade do fundo. Com o fundo dos nomes ativo, a faixa horizontal também cruza o centro, como no hardware.

## Implementação

A origem dos nomes passa a ser a SRAM após a primeira inicialização. Os registros de 12 bytes começam em 0100. Ao iniciar a partida, o código produz uma cópia curta em 2400 para leitores antigos. Os dois elencos em WRAM preservam 160 bytes cada. As equipes especiais continuam lendo a ROM. Os nomes longos são editados no console, sem migrar os campos de oito caracteres do editor pré-ROM.

O runtime usa espaço verificado na ROM de 2 MiB. Não combine o editor interno com estrutura ampliada, rotinas de boot incompatíveis ou outras opções que reservem SRAM. O código não sobrescreve áreas de expansão já ocupadas. A captura fe-partida.png usa nomes sintéticos iguais nos dois lados para testar a largura máxima.

## Reprodução e escopo dos testes

Defina ISSSD_DELUXE_ROM para o arquivo americano e execute node --test tests/deluxe-match-huds-runtime.test.mjs. Para o Snes9x, configure FE_CORE e FE_ROMS conforme fe-testes.md. FE_TEST_ROM aponta para a saída experimental sem cabeçalho e com o editor habilitado. Execute python -B scripts/fe_pad.py usa edit12 para escrever doze letras e iniciar outro processo com a mesma SRAM. O roteiro game12 injeta 720 nomes longos de teste e verifica as duas cópias curtas em partida. Os testes não cobrem todas as cenas ou combinações de melhorias.

## Falas de tempo no Fighting Eleven

python -B scripts/fe_pad.py jp clocktest executa as rotinas E556 e E5B7 do banco 86 com entradas controladas. Os 17 casos estão em fe-tempo.csv. Os IDs 448 a 452 anunciam de um a cinco minutos. O ID 383 corresponde ao último minuto. Nos casos com 00A8 igual a zero, 16D2 até 0100 prioriza o trecho final. Para 16D2 acima disso, 16E8 seleciona o minuto. Os bits de 17C0 evitam repetição e 17C2 mantém a pendência. Com 0086 em zero, o intervalo de 13C0 que libera a fala foi 0360 a 065F. O temporizador 1CB6 e o bloqueio 00C0 também interferem. Esses gatilhos são da narração temporal, separados das respostas de gol. Não há transplante de áudio nesta versão.
