# Vozes japonesas no Deluxe americano

Em Áudios, importe Fighting Eleven original (CRC32 E7559D73). Importar a ROM disponibiliza as prévias durante a sessão. O projeto guarda apenas as seções ativadas. Desligar ambas remove o pacote do projeto. Na seção Narração, escolha uma das 70 chamadas do Deluxe e uma fala para trocar a associação japonesa. O botão de aplicação ativa a narração japonesa inteira com essa troca. Desativar a narração remove as associações personalizadas. A seção Comentários pode ser ativada separadamente. Cada seletor começa desligado. A narração substitui os IDs 1 a 70 por equivalentes temáticos aproximados, mantendo 71 a 74. Os comentários usam a voz adicional e também podem incluir perguntas em japonês. Com ambas as opções desligadas a exportação segue o caminho anterior. Com qualquer uma ligada, o resultado ocupa 4 MiB.

## Eventos da versão americana

A tabela mostra IDs possíveis, sem indicar ordem de reprodução. O código adapta as chamadas americanas em $86:D49F. A fila só aceita o diálogo se houver espaço e após os bloqueios nativos. Da linha de lançamento em diante, a seleção usa um quadro em oito. As variantes usam bits do contador de quadros. As associações por tema são decisões de adaptação, sem equivalência comprovada para todas as condições originais.

|ID EUA|Evento|IDs japoneses possíveis|
|---|---|---|
|39|Apresentação|467, 469, 570|
|10, 56|Defesa do goleiro|1, 13, 67, 99, 558, 115|
|30, 63|Soco ou desvio|69, 51|
|24|Falha do goleiro|55, 52, 4, 559, 89, 8, 88|
|25, 26, 51, 62|Finalização para fora|13, 66, 112, 115, 558, 47, 536|
|50|Gol contra|103|
|70|Gol|373, 259, 248, 260, 102, 105, 87, 572, 104, 71, 118, 537, 90, 550, 72, 554, 63, 111, 80, 73, 65, 82, 94, 555, 59|
|35|Jogo violento|52, 61|
|41|Cartão amarelo|540, 64, 52|
|42|Cartão vermelho|545, 103|
|21|Empate|79, 60, 18, 100, 573|
|19, 20|Fim de jogo|546, 70, 78|
|22|Substituição|544, 118, 543, 548, 574, 541, 547|
|8|Intervalo|323, 565, 556, 84, 572, 69, 113, 114, 559, 83|
|9|Acréscimos|95, 77|
|37, 38|Semifinal ou final|92, 542, 17, 553, 539, 81, 563, 552, 58, 49, 375|
|12, 59|Lançamento|91, 82|
|34|Tabela|82, 91|
|46|Controle de bola|543, 80|
|31|Bloqueio|84, 51, 101, 106|
|33|Mano a mano|48, 541, 547|
|29, 61|Finta|554, 63, 80|
|15, 57|Desarme|51, 84|
|17|Chute forte|535, 572|
|40|Falta|52, 61|
|32|Árbitro manda seguir|25, 76|
|27|Passe em profundidade|91, 82|
|13|Cruzamento|73, 87, 551, 535|
|28, 53|Interceptação|91, 535|
|11|Bola levantada|87, 535|
|14, 58|Cabeçada|535, 572|
|23|Corte|51, 91|
|36|Ultrapassagem|547, 91|
|54|Disputa física|555, 535|
|18|Domínio|535, 543|
|5|Pênalti|48|
|6|Impedimento|538, 13|
|3|Lateral|547, 91|
|1, 66|Escanteio|48, 542|
|7|Replay|368, 60, 573|

A apresentação usa 468 à noite no lugar de 467. Com narrador americano a apresentação começa em 570. A seguir, a seleção por clima de $86:D9E7 da ROM japonesa usa $1E4C e a paridade do quadro. Neve alterna 540 + 97 e 86, sol alterna 559 + 49 e 559 + 556, chuva alterna 86 e 62. O ID 97 representa também o 98. Defesas exigem bits $7000 em $19D2 e quadro par. O bit $2000 seleciona a saída do goleiro. Gols usam $19D0, $0488, alternância e oito contadores para as [28 sequências](fe-gols.csv). Intervalo e acréscimos consultam o placar. O relógio anuncia minutos 1 a 5 com 448 a 452 e o minuto final com 383, com fila livre. No segundo minuto os comentários acrescentam 323 + 565 + 556.

## Evidência e limites

A [lista em português](comentarios-japoneses.md) explica os trechos por contexto. As [chamadas japonesas candidatas](fe-chamadas.csv) incluem referências estáticas. Falta confirmar a ocorrência natural de todas as combinações de flags no Deluxe. As 774 verificações de fila no Snes9x injetam estados controlados. A escuta em partida cobriu a saída de bola nas três combinações ativas antes da inclusão do clima. Execute `node scripts/fe-test-audio.mjs` na raiz com FE_ROMS e FE_CORE configurados.

## Partidas no Snes9x

Execute `node scripts/fe-match-audio.mjs` para gerar ROMs temporárias nas oito combinações de voz original, japonesa, Galvão ou FB96 com comentários ligados ou desligados. O teste usa entradas de controle na partida Inglaterra × Brasil. Não injeta o estado dos lances. O registro mostra o quadro e o ID entregue ao reprodutor em $1D08. Os IDs com prefixo JP identificam as falas adicionais. Um ID americano identifica a chamada mesmo quando o áudio foi substituído.

A matriz verificou a saída de bola e a presença ou ausência da apresentação do comentarista. Nos ensaios adicionais, FE_ACTIONS substituiu a sequência depois da abertura. Estes são exemplos observados em partidas distintas.

|Evento|Chamada americana|Sequência japonesa observada|
|---|---|---|
|Abertura diurna com as duas vozes japonesas|39|467 → 469 → 570 → 559|
|Abertura com voz atual e comentários|39|570 → 559 → 49|
|Cruzamento|13|535|
|Escanteio|1 ou 66|48|
|Falha do goleiro|24|55 ou 52|
|Defesa|56|13 → 99 ou 13 → 115|
|Gol contra|50|103|
|Gol|70|373 → 259 → 65|
|Dois minutos com as duas vozes japonesas|Relógio|449 → 323 → 565 → 556|

Para repetir o ensaio de gol contra, use `rB 60 rA 55 rY 70 A 80 B 80` repetido 45 vezes com a voz americana e comentários. Os mesmos comandos podem resultar em lances diferentes quando se altera a duração das falas. Uma intervenção pode ser interrompida por um lance prioritário. Observar um ID no reprodutor não comprova que o trecho foi ouvido até o fim. Os testes são trechos de partidas, não partidas completas.

## Cartões

Na partida Inglaterra × Brasil com a voz original e comentários japoneses, a sequência de comandos da semente 179 produziu falta (40) no quadro relativo 283 e amarelo (41) no 495. O reprodutor recebeu 540 no quadro 569 e 64 no 623. A contagem começa depois da abertura. O ID 64 descreve a entrada por trás.

O teste de fila com o Snes9x verifica 16 valores do contador de quadros para cada caso. Amarelo sem o bit $0800 em $19D2 recebe 52 e com o bit recebe 540 + 64. Vermelho (42) seleciona 545 ou 103 pelo bit 3 do contador. Esses 48 ensaios verificam a seleção após a chamada do evento, sem provar a ocorrência do cartão no campo.

Para reproduzir o amarelo, defina FE_CARD_SEED=179 e execute `node scripts/fe-match-audio.mjs original` sem FE_TACKLE. Para variar a entrada, use FE_TACKLE=1 e rode com FE_CARD_SEED igual a 0, 60 e 120. Das 180 variações a partir da mesma saída de bola, 23 chegaram à chamada 41. Nenhuma chegou à chamada 42. A contagem descreve estes roteiros, sem estimar a frequência de cartões em partidas comuns.

### Expulsões em partida de dois jogadores

Testado no Deluxe americano com a narração original e os comentários japoneses ligados, em Brasil × Inglaterra. Partindo da mesma saída de bola, os dois controles conduzem jogadas diferentes. Nenhum cartão é injetado nas partidas. O teste observa o byte de disciplina de cada jogador em $7E:3E07 + 10 × índice e os comandos entregues ao reprodutor em $1D08. Os índices abaixo começam em zero e não são números de camisa.

|Lance|Registro|Mudança de cartão|Ordem observada das vozes|
|---|---|---|---|
|Vermelho direto na área|23|00 → 80|Falta, pênalti, vermelho, JP 545, expulsão|
|Primeira advertência|25|00 → 10|Falta, amarelo, JP 540, JP 64|
|Segunda advertência do mesmo jogador|25|10 → 80|Falta, vermelho, JP 545, expulsão|

Na primeira advertência, a resposta 540 + 64 comenta que a entrada veio claramente por trás. Nas duas expulsões, a gravação 545 expressa desapontamento, algo como “Poxa…”. A segunda falta não repete o anúncio sonoro de amarelo. As duas expulsões usam as chamadas americanas 42 e 43. A variante 103 do vermelho foi verificada na fila em condições controladas e não apareceu nessas duas partidas.

O teste de controle é separado. Depois dos dois lances reais, ele restaura o instante anterior à segunda falta em uma cópia descartável, limpa somente o bit de advertência do registro 25 e repete os mesmos comandos. O resultado é amarelo. Isso distingue a expulsão por acúmulo de outra entrada para vermelho direto. Nenhuma ROM original ou SRAM do usuário é modificada.
