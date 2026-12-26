# Matrizes dos escudos da Grade com destaque

60 PNGs transparentes de 128 × 128, nomeados por ID estável da equipe (plusId).
No Editor: Equipes → Artes da grade com destaque (alta definição) → Exportar matriz PNG 128 × 128.
Edite a imagem e importe nesse mesmo campo; o Editor guarda a matriz no projeto e converte para 64 × 64 (até 15 cores visíveis RGB555 e transparência), usada tanto na prévia quanto na ROM. Exportar PNG 64 × 64 entrega a versão indexada.

Os PNGs desta pasta são matrizes padrão. Para aplicar uma alteração sem recompilar os dados padrão, importe a imagem no Editor e salve o projeto. As artes de 32 × 32 das demais telas e as bandeiras não foram alteradas.

A origem de cada imagem está em sources.json. 46 fontes são de alta resolução; oito seleções mantêm as artes anteriores de 32 × 32 redimensionadas, e os seis escudos GG preservam as artes de 24 × 16 fornecidas pelo projeto. Nessas 14 imagens não é possível recuperar os detalhes que não existem na origem; substitua a matriz via Editor quando houver arte melhor. Marcas pertencem aos respectivos titulares.

## Cores e contraste na grade
A partir da revisão de contraste, a Grade com destaque usa por padrão as bandeiras nacionais de referência (72 × 48 de origem, exibidas a 24 × 16 na grade). A opção global **Origem das bandeiras → Bandeiras cadastradas no projeto** recupera o comportamento anterior; importações personalizadas da grade têm prioridade em ambas as opções. Clubes renomeados e equipes GG mantêm suas bandeiras próprias. Nenhuma paleta nativa é alterada.
O renderizador aplica, apenas quando necessário, contorno de 1 pixel na cor que mais contrasta com o fundo atual, sem modificar as matrizes editáveis. A adaptação é reavaliada no destaque e nos cartões, inclusive no cursor selecionado.
O escudo do México foi substituído pela versão colorida de MiquelUoDT/FWC2026-escudos (1500 × 1500).
