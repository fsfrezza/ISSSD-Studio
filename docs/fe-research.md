# Fighting Eleven e Deluxe USA | Pesquisa estática

Atualização em [Testes em execução](fe-testes.md). O catálogo corrigido exclui 256 e 512, ambos com ponteiro zero. As três combinações funcionam nas duas ROMs.

Base d3f00e5. Execute python scripts/inspect_fe.py "pasta das ROMs" com as duas imagens sem cabeçalho externo. O programa confere CRC32, lê arquivos locais e gera somente metadados. Endereços PC em hexadecimal. Nenhum patch aplicado.

## Voz

O JSL $80:BF7E (USA $80:BFAE) recebe o ID em A. No Japão, PC 358EF e 122498 fazem a chamada após máscara 03FF e pulam ID zero. Usam índice Y, registros de três bytes em $81:9264 e contador em $17A6 ou $1930. O primeiro ID 148 se repete com tempos diferentes. USA em 354D3 usa $81:92A2. Há também chamada direta com ID 0078 em 1E526 no Japão. Em 3EB7 há reenvio de $1D2E quando $1D00 está livre. Para comentários opcionais, testar ausência antes de atualizar fila e tempo. Não usar um endereço fictício de amostra.

A rotina japonesa compara com $0077 e testa bits de $2142 antes de buscar o ponteiro de 24 bits em 11C1D + 3 * ID (USA 11D98). O limite de varredura é a quebra do padrão de ponteiros, não um limite provado em execução. Palavra de tamanho em unidades de três bytes. CSV indica o primeiro bloco BRR com END. Não sobrescrever a sobra de registros early. São 572 IDs não nulos para 495 endereços japoneses e 74 para 71 americanos. IDs compartilhando dados não devem ser editados como espaços independentes. A tabela não classifica locutor ou comentarista.

Para mapear eventos, observar escritas em $14A0 e $1900 e registrar PC de origem, Y, A e contador nos dois pontos de chamada durante lances repetidos. Separar IDs solicitados, rejeitados e reenviados. Confirmar pelo ouvido o tipo de fala. Não assumir que cada ID corresponde a um lance.

## Edição durante a partida e pré-ROM

| Campo | SELECT JP / USA | Operação JP / USA | Efeito local |
|---|---|---|---|
| Paleta | 32D67 / 32CCB | 32D9C / 32D00 | byte +6 alto XOR 1 |
| Cabelo | 32DCD / 32D31 | 32E09 / 32D6D | byte +6 baixo, zero bloqueado, 13 volta a 1 |
| Posição | 3304C / 32FB0 | 33082 / 32FE6 | byte +4 alto, 6 volta a 2 |

As rotinas testam máscara 2000 e rejeitam índices 0 e 11. Preservam a outra metade do byte na RAM do banco 7E. Os testes de L/R/X estão no relatório de execução. XOR 1 não percorre sete tons. Uma melhoria futura deve respeitar o catálogo expandido e preservar cabelos especiais.

29 dos 36 blocos americanos de 20 registros de 7 bytes aparecem integralmente na região japonesa iniciada em 50000. Comparar por conteúdo antes de associar seleções. Reutilizar o modelo de deluxe-players.mjs para campos compatíveis. Não importar nomes como se fossem codificados em inglês. Teclado, gravação de nomes e trajeto completo de edição ainda não rastreados.

