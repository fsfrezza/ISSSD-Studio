# Comentários japoneses com a narração do projeto

Ative os comentários e mantenha a narração japonesa desligada. A exportação tenta
primeiro os bancos livres. Se o projeto de 4 MiB não tiver espaço suficiente, o
editor tenta reorganizar os dados em uma cópia. O projeto salvo continua com
as amostras e os gráficos de origem.

- As falas 1 a 70 conservam todos os blocos BRR até o primeiro bloco final,
  inclusive. Falas idênticas compartilham endereço. Os efeitos 71 a 74 mantêm
  seus endereços originais.
- A apresentação usa blocos de 16 bytes compartilhados. O carregador recompõe
  uma bandeira por vez em $7F:8000 antes da transferência para a memória de vídeo.
- Os 1.200 índices de retrato apontam para paletas compartilhadas de 32 bytes.
- O alocador mantém cada amostra inteira em um único banco LoROM. A disposição
  usa a metade superior dos bancos F0 a F3 no Snes9x. Não há redução de taxa
  de amostragem, recodificação nem descarte de comentários.

A compactação depende das rotinas de apresentação e retratos reconhecidas e
do tamanho dos dados personalizados. Se as verificações ou o encaixe falharem,
o editor descarta a tentativa e usa a expansão para 8 MiB.

## Teste de regressão

Defina FE_PACKED_ROM com o caminho de uma exportação de 4 MiB do projeto
com as bandeiras ampliadas e retratos, antes de ativar o áudio japonês.
Defina FE_TEST_COMMENTS=1 e execute `node scripts/fe-test-audio.mjs`.
O teste requer as ROMs de origem em FE_ROMS, Python e o núcleo Snes9x em FE_CORE.
Ele compara as amostras, bandeiras e paletas com as originais, verifica a
expansão quando o carregador é incompatível e executa os eventos de partida
com e sem narração japonesa.
