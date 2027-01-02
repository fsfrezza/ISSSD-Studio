# Telas de abertura e mídia convertida

Em cada aba, **Na ROM** permite escolher **Exibir (padrão)** ou **Inibir**. A exportação remove os gráficos exclusivos das telas inibidas, atualiza as listas de carregamento e omite suas mídias importadas. Se as três forem inibidas, o jogo segue direto ao título. O projeto mantém as mídias para reutilização e registra apenas as telas inibidas em `changes.openingHidden`. O arquivo mantém o tamanho exigido pelo mapeamento LoROM. O espaço liberado dentro da ROM fica preenchido com `FF` até ser reutilizado.

Na versão USA, Konami libera 578 bytes, International libera 406 e We Love Soccer libera 31.395. Remover as duas últimas juntas libera mais 2.980 bytes compartilhados. O total das três é 35.359 bytes distribuídos em blocos. O editor cria uma reserva comum antes da primeira alteração e tenta usar esses blocos antes das reservas próprias de cada módulo. O resumo da exportação informa os bytes liberados, reutilizados e livres. A reutilização não elimina as reservas fixas de código e tabelas de outros recursos.

As abas Konami, International e We Love Soccer oferecem Original, Imagem e Vídeo convertido. Sem alterações, a ROM permanece byte a byte igual; o projeto não ganha campos vazios. `changes.openingMedia` armazena apenas telas substituídas, com os quadros já convertidos, paletas e tempos dos fades. Nenhum MP4 é executado diretamente pelo SNES.

Imagens mantêm a proporção dentro de 256 × 224, com bordas pretas quando necessário. O conversor usa paleta de até 16 cores por quadro, tiles 4bpp deduplicados e compressão Konami. Vídeos importam o trecho inicial de até cinco segundos, até trinta quadros por tela, seis fps alvo e até 84 quadros no conjunto. A quantidade da última importação é reduzida se as outras telas já ocuparem esse limite. O áudio do arquivo não é importado; músicas nativas não são substituídas.

O vídeo é experimental: a descompressão e a transferência para VRAM ocorrem com apagamento de tela, podendo produzir intervalos pretos. A velocidade efetiva varia com a complexidade dos quadros. Não é reprodução fluida de vídeo moderno. O navegador oferece reprodução dos quadros convertidos e dos fades; referências originais são imagens estáticas.

Fade-in/fade-out variam de zero a três segundos, em passos de 0,25 s. A permanência da imagem varia de 0,5 a dez segundos. A duração dos vídeos segue seus quadros; Start/Select avança. A importação valida a geração completa antes de substituir a mídia anterior no projeto.

Para mídia personalizada ativa, o escritor amplia para 4 MiB, reserva código em `0x240000`, paletas e diretórios no mesmo banco e quadros entre `0x250000` e `0x3F8000`. Descritores do leitor nativo ficam em `0x17B80–0x18000`, preservando a tabela de estatísticas em `0x17B60`. Toda reserva e os três pontos de entrada nativos são verificados. Limites ou conflitos bloqueiam a exportação sem alterar o projeto original.

As etapas substituídas ignoram sua animação nativa e usam a nova mídia. As etapas originais seguintes recuperam a configuração gráfica nativa antes de continuar. A tela de título, grupos, GG secreto, jogadores e recursos visuais permanecem independentes. Testes no Snes9x cobriram três imagens em sequência, quadros de vídeo distintos, retomada da etapa original seguinte e chegada à tela de título.

As prévias pós-título usam as capturas fornecidas pelo usuário, com máscaras nas áreas dos campos editáveis. Brasil, Inglaterra e U.S.A. são exemplos fixos. Seleção de estádio e Anúncio da partida têm campos separados, mas continuam usando os mesmos caminhos de projeto. A fonte substituta possui glifos amostrados das capturas e aproximações para os demais caracteres.

## Reserva comum da ROM

Cada exportação cria uma instância de `RomSpace`. Os módulos usam `romSpace.take(nome, tamanho, alinhamento)` para obter um endereço físico sem cabeçalho. O retorno `null` indica que nenhum intervalo comporta o bloco. Nesse caso o módulo usa sua alternativa original. O alocador prioriza o menor intervalo suficiente, preserva as sobras e respeita os bancos de 32 KiB. Tentativas de compactação descartadas devolvem suas reservas.

O espaço atende tabelas de equipes, identidade visual, fotos, retratos, táticas, cores dos números, nomes, título, abertura, escudos, pré-partida, estádio, anúncios, placar, estatísticas, menus, competições e áudio. O resultado da exportação registra em `openingSpace.allocations` o módulo e o intervalo de cada reserva, com fim exclusivo.

Alterações que substituem bytes no próprio endereço continuam no local original. Rotinas com saltos no mesmo banco, tabelas com endereço fixo e índices compactos que codificam apenas bancos expandidos conservam seus limites. Um bloco precisa caber inteiro em um intervalo compatível. Por isso uma alteração pode exigir expansão mesmo com bytes livres.

## Painel Espaço da ROM

Ao abrir a ROM, expanda **Espaço da ROM** acima da mensagem de estado. O painel mede as alterações locais após uma pausa de digitação de 300 ms. A análise usa uma cópia de trabalho em memória, sem montar o arquivo final, calcular seu checksum ou iniciar um download. Em projetos grandes o primeiro resultado é parcial até a conclusão dos gráficos e do áudio.

O saldo inclui a reserva comum e os intervalos de expansão utilizáveis pelo empacotador de telas no tamanho atual. Para uma ROM de 2 MiB, a capacidade em caso de expansão aparece separadamente. O maior bloco indica quanto cabe em uma única reserva antes de alinhar seu endereço. As margens de segurança e as áreas exclusivas não entram no saldo livre.

A tabela mostra, por etapa, quanto saiu da reserva comum, quanto deixou de ficar disponível na expansão e quantos bytes foram substituídos na área original. A coluna de substituições não integra o consumo de espaço livre. Recursos que compartilham um único atlas ou uma rotina aparecem agrupados.
