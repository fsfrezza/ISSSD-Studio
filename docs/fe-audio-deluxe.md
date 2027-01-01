# Vozes japonesas no Deluxe americano

Em Áudios, importe Fighting Eleven original (CRC32 E7559D73). Salve o projeto para reter as amostras. Cada seletor começa desligado. A narração substitui os IDs 1 a 70 por equivalentes temáticos aproximados, mantendo 71 a 74. Os comentários usam a voz adicional e também podem incluir perguntas em japonês. Com ambas as opções desligadas a exportação segue o caminho anterior. Com qualquer uma ligada, o resultado ocupa 4 MiB.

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

A [lista em português](comentarios-japoneses.md) explica os trechos por contexto. As [chamadas japonesas candidatas](fe-chamadas.csv) incluem referências estáticas. Falta confirmar a ocorrência natural de todas as combinações de flags no Deluxe. As 726 verificações de fila no Snes9x injetam estados controlados. A escuta em partida cobriu a saída de bola nas três combinações ativas antes da inclusão do clima. Execute `node scripts/fe-test-audio.mjs` na raiz com FE_ROMS e FE_CORE configurados.
