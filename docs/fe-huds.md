# HUDs e editor de nomes · Deluxe USA

O projeto oficial permanece separado. Na pasta research, execute npm run serve:deluxe com ISSSD_DELUXE_PORT definido para uma porta livre. Abra a ROM americana original e trabalhe em uma cópia do projeto.

* Em Correções e Melhorias, o editor interno ativa 16 KiB de SRAM. Ao habilitar sem ajustes inferiores anteriores, a página HUDs recebe o estilo compacto de 12 letras e oculta a posição. Exportar um projeto antigo sem alterações mantém o original.
* No menu principal, abra Opções → Editar nomes. Configurações leva às opções originais. O atalho SELECT ao ligar continua disponível. Use L/R para trocar a seleção, ↑/↓ para escolher o jogador e ←/→ para mover o cursor. A abre o teclado de 64 teclas. Use o direcional e A para inserir letras, números, ponto e hífen. X avança o cursor, Y grava um espaço e B sai do teclado. A escrita na SRAM é imediata. START atualiza a cópia curta e volta ao submenu ou inicia o jogo pelo atalho. Use um save exclusivo.
* Para testar uma ROM exportada, defina FE_TEST_ROM e execute `python -B scripts/fe_pad.py usa optnames` e `python -B scripts/fe_pad.py usa edit12`. O primeiro teste usa o menu, edita os dois extremos do elenco e verifica os 720 registros e o retorno às configurações. O segundo usa SELECT e reabre a SRAM em outro processo.
* HUDs mantém os controles de placar e relógio. A área inferior permite configurar nomes, fonte, cor, limite e fundos. A prévia usa uma captura de partida do teste com a ROM fornecida. Os nomes e a posição simulam atacantes. O console quantiza a cor para 15 bits. As fontes compactas representam letras latinas em maiúsculas e sinais básicos. Outros sinais podem aparecer como interrogação.
* Escolha Só nome e número, Com sigla editável ou Original da ROM. As siglas usam 1 a 3 letras A–Z. O número é desenhado separadamente. O minimapa conserva sua posição. A largura do fundo do minimapa é ajustável.
* As barras de opacidade controlam separadamente o fundo dos nomes e o do minimapa. Em 0% o fundo desaparece e em 100% o jogo usa a translucidez original. A ROM usa as janelas de cor do SNES por linha de vídeo. Valores intermediários podem mostrar listras finas. Os nomes, as carinhas e os pontos do minimapa continuam visíveis.
* Em **Personalizar fonte**, selecione **Estádio automática**. Até oito caracteres ocupam células de 8 × 12 pixels. De nove a doze, as células medem 5 × 8 pixels. Os nomes personalizados ficam junto às carinhas, com a sobra de espaço voltada para o centro. O teclado interno é opcional.

## Implementação

A origem dos nomes passa a ser a SRAM após a primeira inicialização. Os registros de 12 bytes começam em 0100. Ao iniciar a partida, o código produz uma cópia curta em 2400 para leitores antigos. Os dois elencos em WRAM preservam 160 bytes cada. As equipes especiais continuam lendo a ROM. Com o editor interno habilitado, o editor pré-ROM aceita até 12 caracteres e grava os 720 nomes em 184400. Uma SRAM já inicializada tem prioridade. Para verificar uma nova exportação sem perder edições do console, use outro arquivo de save.

A rotina de menus em 85:9A44 trata os nomes longos dos dois elencos em D478 e D518. Leitores que não passam por essa rotina podem continuar exibindo oito caracteres.

Os endereços descritos acima correspondem à estrutura original de 36 equipes. Estruturas de 42, 48, 54 e 60 seleções usam a expansão de 4 MiB e separam os nomes no banco de SRAM $71. O código não sobrescreve áreas de expansão já ocupadas. A captura fe-partida.png usa nomes sintéticos iguais nos dois lados para testar a largura máxima.

## Reprodução e escopo dos testes

Defina ISSSD_DELUXE_ROM para o arquivo americano e execute node --test tests/deluxe-match-huds-runtime.test.mjs. Para o Snes9x, configure FE_CORE e FE_ROMS conforme fe-testes.md. FE_TEST_ROM aponta para a saída experimental sem cabeçalho e com o editor habilitado. Execute python -B scripts/fe_pad.py usa edit12 para escrever doze letras e iniciar outro processo com a mesma SRAM. O roteiro game12 injeta 720 nomes longos de teste e verifica as duas cópias curtas em partida. Os testes não cobrem todas as cenas ou combinações de melhorias.

## Falas de tempo no Fighting Eleven

python -B scripts/fe_pad.py jp clocktest executa as rotinas E556 e E5B7 do banco 86 com entradas controladas. Os 17 casos estão em fe-tempo.csv. Os IDs 448 a 452 anunciam de um a cinco minutos. O ID 383 corresponde ao último minuto. Nos casos com 00A8 igual a zero, 16D2 até 0100 prioriza o trecho final. Para 16D2 acima disso, 16E8 seleciona o minuto. Os bits de 17C0 evitam repetição e 17C2 mantém a pendência. Com 0086 em zero, o intervalo de 13C0 que libera a fala foi 0360 a 065F. O temporizador 1CB6 e o bloqueio 00C0 também interferem. Esses gatilhos são da narração temporal, separados das respostas de gol. Não há transplante de áudio nesta versão.

## Diálogo após defesas

O teste python -B scripts/fe_pad.py jp savecall cobre 128 combinações na entrada 86:E767 após a preparação da defesa. Veja [os resultados](fe-defesas.csv). Com 19D2 sem bits em 7000 ou com 003A ímpar, não houve pergunta e os bits permaneceram. Nos outros casos, 003A módulo 4 igual a 0 escolheu a pergunta 1 e igual a 2 escolheu 13. O bit 2000 priorizou a resposta 67. Nos demais casos, 0078 módulo 4 escolheu 99, 558, 115 ou 99, respectivamente. O jogo limpa os três bits após a escolha. A resposta fica pendente. O teste não determina todas as condições da partida que armam esses bits.

## Listas com 12 caracteres

Na [escalação](fe-escalacao.png) e nos [pênaltis](fe-penaltis.png), os nomes longos usam os oito blocos da coluna. São 60 pixels de texto e dois de margem de cada lado. Os nomes curtos mantêm a fonte original. O teste de um jogador percorreu titulares e reservas com todo o elenco de 12 caracteres. Para evitar sobreposição dos gráficos, a transferência do primeiro elenco usa temporariamente as lacunas 22C0–23BF e 3A80–3FFF da SRAM. A exibição simultânea de dois elencos longos ainda precisa de validação.

## Condição atual no HUD

Na aba HUDs, marque Personalizar fonte e escolha 12 px. A fonte Estádio ocupa oito pixels por letra em nomes de até oito caracteres e cinco nos demais, com até 60 dos 64 pixels da área. A altura é mantida. A sombra pode ser fixa, dinâmica ou desativada. Para reproduzir [a comparação](fe-hud-preta.png), escolha Dinâmica, marque Inverter preenchimento e sombra e selecione branco ou preto como cor da sombra.

As comparações nativas em 80:CAA4 e 80:CB17 fornecem o índice do jogador exibido por equipe antes da saída por nome inalterado. A leitura do byte de condição em 7E:3E08 e 7E:3ED0, com passo de dez bytes, ocorre a cada chamada. A orientação em 0DA4 e 0EA4 determina a paleta. Isso acompanha os jogadores indicados pelo jogo, inclusive o defensor. Não se exige posse para exibir a cor.

Com FE_TEST_ROM apontando para a exportação de teste dinâmica invertida, use hudprobe e a sequência game12 seguida de checkcolors (branco), checkblack (preto) ou moods 12 checkplayers (branco). Os testes alteram a memória após o início, verificam as cinco cores dos dois lados e acompanham a troca de jogador em 240 quadros. Não demonstram que a condição mude naturalmente por cansaço. As imagens fe-hud-5-cores.png e fe-hud-5-preta.png são as capturas sem ampliação.

## Prévia de melhoria opcional · Carinha de condição no HUD

[Comparar as cinco condições](hud-carinha.html) ou [ver a imagem](hud-carinha.png). Proposta para Correções e Melhorias, desativada por padrão. A carinha fica à direita do número e deve seguir a condição atual de cada jogador exibido. A página usa uma captura de partida e os gráficos do editor. A opção ainda não altera o jogo.

## Carinhas animadas nas laterais

Em Correções e Melhorias, marque **Exibir carinhas animadas ao lado dos nomes**. Na aba HUDs, a condição de exemplo permite conferir as cinco animações. O jogo lê cada jogador separadamente. A opção é independente da fonte, da sombra e do editor de nomes. Um projeto sem a opção não instala a rotina.

[Vídeo de sete segundos](fe-carinhas.mp4) com nomes de teste e [capturas das cinco condições](fe-carinhas.png). A ROM usa os 12 quadros do editor por condição convertidos para quatro blocos de 2 bpp, com três cores e transparência. A rotina usa o contador 003A, as paletas 4 e 5 do BG3 e os blocos 1A0 a 1A7. Ela reserva espaço livre no fim de um banco após aplicar as demais melhorias. A ausência de espaço interrompe a exportação.

No Snes9x com FE_TEST_ROM, execute o roteiro hudprobe com a sequência de partida de game12 e o token checkfaces. Ele varia os valores dos dois elencos após a saída de bola e compara os pixels das duas animações. Para verificar trocas de jogador, exporte com fonte de 12 px, sombra dinâmica invertida branca e acrescente moods 12 checkplayers checkfaces após a sequência. O teste verifica o jogador em 16E4 durante uma troca e exige que o índice em 16DA ou 16DC seja atualizado no quadro seguinte. O token recordfaces grava uma demonstração sem áudio via FFmpeg.

## Teclado opcional e elencos expandidos

Desmarcar a melhoria remove o caminho de edição em Opções e o atalho SELECT. Se houver nomes com mais de oito caracteres, a exportação conserva as tabelas longas e a SRAM para exibição. O save já inicializado continua tendo prioridade. Sem nomes longos nem teclado o módulo não é instalado.

Com 60 equipes, a SRAM de 64 KiB usa o banco $71 para os nomes. O teste `node scripts/fe-test-names60.mjs` lê a estrutura e os 1.200 jogadores de Deluxe.issdproj, ativa a opção em uma cópia, edita o primeiro jogador de cada equipe e o último da seleção 60, confere os registros longos e curtos e reabre o save em outro processo. Depois desativa a opção e verifica o acesso às configurações nativas. O teste não modifica o projeto salvo.
