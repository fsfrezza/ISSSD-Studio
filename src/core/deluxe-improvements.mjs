// Inventory grounded in the Plus editor's special-rules catalog and Deluxe writers.
// Presence in the Plus ROM is distinct from a patch implemented for original Deluxe.
const item=(id,label,description,extra={})=>Object.freeze({id,label,description,status:'pending-mapping',...extra});
export const IMPROVEMENT_SECTIONS=Object.freeze([
 {id:'plus-rom',title:'Melhorias já presentes na ROM Plus',description:'Estas sete melhorias constavam como incluídas na base do Editor Plus. As opções disponíveis podem ser ativadas separadamente no Deluxe.',items:[
  item('low-goal-kick','Tiro de meta rasteiro com B','Permite uma reposição rasteira usando B.',{plusKey:'shortGoalKickB',status:'available',capability:'gameplay'}),
  item('final-attack','Aguardar o último ataque','Preserva o ataque dentro da área adversária antes de encerrar o tempo.',{plusKey:'lastAttackProtection',status:'available',capability:'gameplay'}),
  item('match-hour','Escolha do horário da partida','Libera a escolha do horário da partida.',{plusKey:'matchTimeSelection',status:'available',capability:'gameplay'}),
  item('one-minute','Partida de 1 minuto','Acrescenta a duração de um minuto às opções de tempo.',{plusKey:'oneMinuteMatch',status:'available',capability:'gameplay'}),
  item('penalty-interference','Corrigir interferência na cobrança de pênalti','Correção de entrada dos controles na cobrança; é distinta da correção do replay.',{plusKey:'penaltyInputFix',status:'available',capability:'gameplay'}),
  item('password-save','Salvar progresso por bateria','Grava o password de progresso na bateria e o preenche ao voltar à tela de password, inclusive após desligar.',{plusKey:'batterySave',status:'available',capability:'gameplay'}),
  item('controller-one-codes','Códigos secretos pelo controle 1 ou 2','Permite digitar os códigos secretos em qualquer um dos controles.',{plusKey:'playerOneSecretCodes',status:'available',capability:'gameplay'}),
 ]},
 {id:'plus-options',title:'Opções adicionais do Editor Plus',description:'As três opções existiam no Editor Plus. As disponíveis têm adaptação própria para o Deluxe; as demais aguardam validação.',items:[
  item('backpass','Punição por recuo ao goleiro','Ao agarrar com as mãos um recuo proibido, aplica pênalti após a breve animação. O domínio com os pés continua permitido.',{plusKey:'goalkeeperBackpassNoHands',status:'available',capability:'gameplay'}),
  item('goalkeeper-free-kick','Goleiro como batedor de faltas (experimental)','Permite escolher o goleiro como batedor oficial na tela de Substituições. Portado do Plus; a estabilidade durante a partida ainda requer teste.',{plusKey:'goalkeeperFreeKickTaker',status:'available',capability:'gameplay'}),
  item('goalkeeper-corner','Goleiro como batedor de escanteios','Permite escolher o goleiro como batedor oficial de escanteios, independentemente das faltas.',{plusKey:'goalkeeperCornerKickTaker',status:'available',capability:'gameplay'}),
 ]},
 {id:'deluxe-gameplay',title:'Jogabilidade do Deluxe',description:'Opções para alterar as regras da partida.',items:[
  item('modern-kickoff','Saída de bola moderna (kickoff)','Um jogador fica no círculo central, virado para o próprio campo. Pressione B, A ou X para iniciar a jogada com o comando escolhido. O relógio aguarda o primeiro toque.',{status:'available',capability:'gameplay'}),
 ]},
 {id:'secret-codes',title:'Códigos secretos',description:'Recompensas adicionais para os códigos originais.',items:[
  item('dog-skill-code','Transformar juiz em cachorro','Nos controles 1 e 2: ↑ ↑ ↓ ↓ ← → ← → B A transforma o juiz em cachorro, sem liberar equipes. B A X Y libera 999 pontos para Skills após o desbloqueio, sem exigir sequência imediata.',{status:'available',capability:'gameplay'}),
  item('secret-team-skill-codes','Liberar equipes secretas e 999 pontos de Skills','Nos controles 1 e 2: R ↑ ↓ L X B ← A → Y libera equipes secretas e árbitro cachorro. B A X Y funciona a qualquer momento após um dos dois desbloqueios.',{status:'available',capability:'gameplay'}),
  item('golden-ball-code','Bola dourada (código B A L L)','Digite B A L L na tela de título pelo controle 1 ou 2, antes ou depois dos outros códigos, para ativar a bola dourada durante as partidas com latido de confirmação.',{status:'available',capability:'gameplay'}),
 ]},
 {id:'optional-visuals',title:'Patches visuais adicionais',description:'Opções independentes, desativadas por padrão.',items:[
  item('independent-shirt-number-color','Permitir escolher a cor do número da camisa','Experimental: configure as cores titular e reserva na aba Equipes. Requer homologação em partida.',{status:'available',capability:'gameplay'}),
 ]},
 {id:'structure',title:'Diferenças de estrutura: Deluxe, Plus e versão GG',description:'O Deluxe inicia com 36 equipes regulares. A Plus possui 54 regulares em nove grupos de seis, mais All Star e Autores. Na versão GG são 60: 54 regulares e seis GG no grupo secreto.',items:[
  item('deluxe-base','ROM Deluxe original como base','Abre a Deluxe original e gera uma cópia com as alterações do projeto.',{status:'available',capability:'always'}),
  item('plus-groups','Nove grupos regulares de seis equipes','A estrutura ampliada suporta os nove grupos regulares. A organização e os nomes salvos no projeto são preservados.',{status:'available',capability:'groups'}),
  item('gg-secret','Seis equipes GG no grupo secreto','Adiposos, Bugigangas, Encefalicos, Macucos, Teluricos e Vaporosos ocupam o grupo secreto; não são um décimo grupo regular nem seis equipes somadas aos dois All Stars.',{status:'available',capability:'gg'}),
  item('team-visuals','Bandeiras, uniformes e aparência próprios por equipe','O projeto de referência guarda os recursos das 60 equipes por identidade. Fotografias de seleção e retratos têm adaptação separada.',{status:'available',capability:'visuals'}),
  item('expansion','Expansão automática para 4 MB quando necessária','A exportação amplia a ROM quando a estrutura, os recursos visuais ou as mídias de abertura exigem espaço.',{status:'available',capability:'expansion'}),
  item('individual-tactics','Táticas individualizadas por equipe','Edite as 16 formações de cada equipe, posições, funções DF/MF/FW e Atacar. Escolha o esquema inicial separadamente. Aplicado automaticamente ao gerar a ROM.',{status:'available',capability:'tactics'}),
 ]},
 {id:'editor',title:'Recursos de edição automáticos',description:'Não exigem caixas de seleção: as edições salvas no projeto são aplicadas automaticamente ao gerar a ROM.',items:[
  item('opening-media','Substituir as três telas de abertura por imagem ou vídeo','Imagem e vídeo convertido em quadros SNES, com fades, escala proporcional e deslocamento X/Y antes da importação. Vídeo experimental, sem áudio importado e limitado pelo espaço da ROM.',{status:'available',capability:'opening'}),
  item('team-photos','Fotos próprias na seleção de equipes','Importa poses, rostos, acessórios e cinco paletas por equipe; exibe a formação na aba Equipes.',{status:'available',capability:'photos'}),
  item('player-closeups','Aparência individual no telão','Acompanha automaticamente as edições de aparência na aba Jogadores, preservando as paletas de cenas das 60 equipes. Fotografias individuais e demais cenas ainda não são editáveis.',{status:'available',capability:'appearance'}),
  item('group-editing','Trocar equipes e grupos e editar nomes de grupos','Disponível na aba Grupos, incluindo os dados do grupo secreto quando o projeto os contém.',{status:'available',capability:'always'}),
  item('player-editing','Editar os jogadores das equipes habilitadas','Nomes, números, posições e atributos das equipes contidas no projeto, incluindo os 1.200 jogadores na versão de 60 equipes.',{status:'available',capability:'always'}),
  item('title-menu-editing','Editar tela de título e menu principal','Camadas, imagens, textos e cores nos recursos já adaptados ao Deluxe.',{status:'available',capability:'always'}),
  item('text-editing','Editar textos e aplicar português','Textos organizados por tela, com restauração e validação do espaço disponível.',{status:'available',capability:'always'}),
  item('audio-editing','Editar sons e vozes','Substituição e restauração de amostras, com os catálogos de áudio disponíveis na aba Sons e vozes.',{status:'available',capability:'always'}),
  item('stadium-editing','Editar cores dos estádios','Paletas dos oito estádios originais na aba Estádios.',{status:'available',capability:'always'}),
  item('uniform-flag-pixels','Editar uniformes e bandeiras por pixels','Edite o desenho e as cores próprios da equipe, com lápis, preenchimento, conta-gotas, desfazer/refazer e importação de imagem.',{status:'available',capability:'visuals'}),
  item('player-appearance-editing','Editar pele e cabelo por jogador','Prévias nativas de frente, costas e perfil, 16 tipos de cabelo para jogadores de linha, dois conjuntos de pele/cabelo e cores independentes dos goleiros. O formato do cabelo do goleiro ainda é fixo.',{status:'available',capability:'appearance'}),
 ]},
 {id:'planned',title:'Planejadas e experimentais',description:'Itens ainda indisponíveis. Nenhum deles é aplicado à ROM por aparecer nesta lista.',items:[
  item('penalty-replay','Impedir defesa da bola durante o replay do pênalti','Trecho candidato da PB9T isolado e realocado sem colisão com a proteção da cobrança. Ainda falta comprovar a correção durante o replay; não aplicado automaticamente.'),
  item('backpass-direct-free-kick','Recuo punido com tiro livre dentro da área','Alternativa experimental à punição por pênalti, com posicionamento de barreira e goleiro ainda em revisão.'),
  item('second-touch','Punir segundo toque em faltas, laterais e escanteios','Ao tocar novamente na bola antes de outro jogador, o cobrador comete infração e concede falta ao adversário no local. Ainda sem patch validado para o Deluxe.'),
  item('goalkeeper-stability','Corrigir travamentos nas rotinas do goleiro','Revisar seleção de batedor, preparação da bola e substituições antes de disponibilizar os patches de goleiro no Deluxe.'),
 ]},
].map(section=>Object.freeze({...section,items:Object.freeze(section.items)})));
export const IMPROVEMENTS=Object.freeze(IMPROVEMENT_SECTIONS.flatMap(s=>s.items));
export function deluxeImprovementState(item,project){
 if(item.status!=='available')return {kind:'pending',label:'Aguardando adaptação / validação'};
 const s=project?.changes?.structure,visuals=project?.changes?.teamVisuals,opening=Object.keys(project?.changes?.openingMedia??{}).length>0;
 if(item.capability==='gameplay')return project?.changes?.improvements?.includes(item.id)?{kind:'active',label:'Aplicar ao gerar a ROM'}:{kind:'inactive',label:'Desativada'};
 if(item.capability==='always')return {kind:'available',label:'Disponível no Editor Deluxe'};
 if(!project)return {kind:'available',label:'Abra um projeto para conferir'};
 const active={appearance:Object.values(project?.changes?.players??{}).some(p=>p.appearance),groups:s?.groups?.length===9,gg:s?.teams?.length===60&&s.groups?.length===9&&s.secret?.length===6&&new Set(s.secret.map(slot=>s.teams[slot]?.plusId??slot)).size===6&&s.secret.every(slot=>(s.teams[slot]?.plusId??slot)>=54&&(s.teams[slot]?.plusId??slot)<60)&&s.groups.every(row=>row.every(slot=>!s.secret.includes(slot))),visuals:!!visuals,photos:!!project?.changes?.teamPhotos,tactics:!!project?.changes?.tactics,opening,expansion:Object.values(project?.changes?.players??{}).some(p=>p.appearance)||project?.changes?.improvements?.some(id=>id==='goalkeeper-corner'||id==='goalkeeper-free-kick')||project?.changes?.improvements?.includes('backpass')||s?.teams?.length===60||!!visuals||opening||!!project?.changes?.teamPhotos||!!project?.changes?.tactics}[item.capability];
 if(['appearance','tactics','opening','visuals','photos'].includes(item.capability))return active?{kind:'active',label:'Aplicação automática na ROM'}:{kind:'available',label:'Disponível · automática ao editar'};
 return active?{kind:'active',label:item.capability==='expansion'?'Automática ao gerar a ROM':'Presente no projeto'}:{kind:'inactive',label:'Não aplicado neste projeto'};
}
export function deluxeStructureSummary(project){
 const s=project?.changes?.structure;if(!s)return project?'Projeto com a estrutura original Deluxe.':'Abra a ROM ou um projeto para conferir sua estrutura.';
 const gg=deluxeImprovementState(IMPROVEMENTS.find(i=>i.id==='gg-secret'),project).kind==='active';
 return s.teams.length+' equipes · '+s.groups.length+' grupos regulares'+(s.secret?' · '+s.secret.length+' equipes secretas':'')+(gg?' · GG secreto preservado':'')+'.';
}
