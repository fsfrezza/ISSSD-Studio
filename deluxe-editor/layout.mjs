const pages={
 'cup-intro-screen':['Copa do Mundo · abertura','Edite o título e a composição da abertura existente.'],
 'league-intro-screen':['Liga Mundial · abertura','Edite o título e a composição da abertura existente.'],
 tactics:['Táticas e formações','Edite posições, funções e Atacar de forma independente para cada equipe.'],
 options:['Opções','Personalize os campos de nível, duração, som e acesso às regras.'],
 rules:['Regras e árbitro','Personalize faltas, cartões, impedimento, prorrogação e arbitragem.'],
 training:['Treinos','Personalize a escolha do modo e exercícios, mantendo o desafio e os recordes originais.'],
 'league-table-screen':['Liga · tabelas','Personalize jogos, resultados e classificação da Liga Mundial.'],
 'competition-menu':['Competições · consulta','Personalize o fundo e a borda do menu nativo.'],
 'competition-defeat':['Competições · derrota','Personalize o fundo e as mensagens de encerramento.'],
 'competition-victory':['Competições · vitória','Edite os textos nativos e o tempo de espera da celebração.'],
 'competition-password':['Competições · senha','Edite o menu de continuação e a tonalidade da tela de emissão.'],
 'cup-bracket-screen':['Copa · eliminatórias','Personalize o fundo, os painéis e as conexões do chaveamento nativo.'],
 'cup-group-screen':['Copa do Mundo · fase de grupos','Personalize as duas visualizações da tabela de grupos existente.'],
 championship:['Copa do Mundo','Defina as 32 equipes e seus quatro potes de sorteio.'],
 megacup:['Liga Mundial','Escolha turno único ou turno e returno.'],
 scenarios:['Cenários','Edite as equipes, placares, tempo e descrição dos 12 desafios.'],
 'match-announcement':['Anúncio da partida','Edite os rótulos; Brasil, Inglaterra e U.S.A. permanecem como exemplos.'],
 'match-intro':['Apresentação da partida','Configure os elementos exibidos na apresentação das equipes.'],
 scoreboard:["HUD's na Partida",'Personalize o placar, o relógio, os jogadores e o minimapa durante a partida.'],
 'match-statistics':['Estatísticas','Configure as colunas, siglas e o histórico de gols.'],
 'match-notices':['Avisos na partida','Personalize os 17 avisos gráficos exibidos durante o jogo.'],
 'opening-konami':['Tela 1 · Konami','Substitua a primeira tela por imagem ou vídeo convertido para o SNES.'],
 'opening-international':['Tela 2 · International','Preserve a animação original ou importe sua própria mídia.'],
 'opening-we-love-soccer':['Tela 3 · We Love Soccer','Edite a mídia e os fades da última etapa da abertura.'],
 'open-game':['Jogatina','Edite as três opções e as descrições do tipo de partida.'],
 'player-count':['Número de jogadores','Escolha a disposição e simule os limites de cada modo.'],
 'team-selection':['Seleção de equipes','Personalize o layout, as cores e a navegação da tela de seleção de equipes.'],
 handicap:['Handicap','Edite os textos da tela de vantagem e confira sua composição.'],
 'pre-match':['Menu pré-partida','Edite os rótulos gráficos de preparação, treino e desafio.'],
 'stadium-screen':['Seleção de estádio','Edite os títulos, os países e as condições da tela de seleção.'],
 teams:['Equipes','Personalize as equipes da estrutura ampliada.'],
 groups:['Grupos','Organize as equipes e os grupos do projeto, incluindo o grupo secreto.'],
 players:['Jogadores','Edite os jogadores das equipes habilitadas no projeto.'],
 overview:['Visão geral','Abra a ROM original ou continue um projeto.\nSalve o projeto para continuar depois ou gere uma cópia da ROM com suas alterações.'],
 'title-screen':['Tela de título','Edite a composição, as cores e os textos da tela anterior ao menu principal.'],
 menu:['Menu principal','Personalize os nomes e confira a tipografia na prévia.'],
 texts:['Textos','Edite as frases do jogo, organizadas por tela.'],
 cursor:['Cursor','Personalize as instruções dos controles e da seleção de jogadores.'],
 stadiums:['Estádios','Visualize os campos e suas dimensões e ajuste as cores das paletas dos oito estádios originais.'],
 sounds:['Sons e vozes','Ouça, substitua e restaure as amostras de áudio.'],
 improvements:['Correções e Melhorias','Recursos da Plus, diferenças para o Deluxe e estado do projeto atual.'],
};
const panels=[...document.querySelectorAll('[data-panel]')],buttons=[...document.querySelectorAll('[data-page]')];
let active='overview',ready=false;
function selectPage(id){
 if(!Object.hasOwn(pages,id)||(!ready&&id!=='overview'))return;
 active=id;
 for(const panel of panels)panel.hidden=panel.dataset.panel!==id;
 document.dispatchEvent?.(new CustomEvent('deluxe:panel-open',{detail:id}));
 if(id==='overview')document.dispatchEvent?.(new CustomEvent('deluxe:overview-open'));
 if(id==='title-screen')document.dispatchEvent?.(new CustomEvent('deluxe:title-screen-open'));
 if(id==='team-selection')document.dispatchEvent?.(new CustomEvent('deluxe:team-selection-open'));
 if(id==='cup-intro-screen'||id==='league-intro-screen')document.dispatchEvent?.(new CustomEvent('deluxe:competition-intro-open'));
 if(id==='league-table-screen')document.dispatchEvent?.(new CustomEvent('deluxe:league-table-open'));
 if(['competition-menu','competition-defeat','competition-victory','competition-password'].includes(id))document.dispatchEvent?.(new CustomEvent('deluxe:competition-presentation-open'));
 if(id==='cup-bracket-screen')document.dispatchEvent?.(new CustomEvent('deluxe:cup-bracket-open'));
 if(id==='cup-group-screen')document.dispatchEvent?.(new CustomEvent('deluxe:cup-group-open'));
 if(id==='championship')document.dispatchEvent?.(new CustomEvent('deluxe:championship-open'));
 if(id==='megacup')document.dispatchEvent?.(new CustomEvent('deluxe:megacup-open'));
 if(id==='scenarios')document.dispatchEvent?.(new CustomEvent('deluxe:scenarios-open'));
 for(const button of buttons){if(button.dataset.page===id)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}
 document.getElementById('pageTitle').textContent=pages[id][0];
 document.getElementById('pageDescription').textContent=pages[id][1];
 document.getElementById('expandAll').disabled=false;document.getElementById('collapseAll').disabled=false;
}
function setEditorReady(value){ready=!!value;for(const button of buttons)button.hidden=!ready&&button.dataset.page!=='overview';if(!ready)selectPage('overview');}
document.addEventListener('deluxe:editor-ready',event=>setEditorReady(event.detail));
for(const button of buttons)button.addEventListener('click',()=>selectPage(button.dataset.page));
function setExpanded(open){const panel=panels.find(p=>p.dataset.panel===active);if(panel)for(const section of panel.querySelectorAll('details'))section.open=open;}
document.getElementById('expandAll').addEventListener('click',()=>setExpanded(true));
document.getElementById('collapseAll').addEventListener('click',()=>setExpanded(false));
setEditorReady(false);
