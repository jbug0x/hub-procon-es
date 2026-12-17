import type { QuizQuestion } from "@hub/game-quiz/schema";

/**
 * Perguntas de EXEMPLO dos quizzes de exemplo (comando sample-games), para testar o jogo
 * antes do painel. Precisam de revisão do Procon-ES antes de ir para os tablets de verdade.
 * Chave = slug do jogo. Referências: CDC (Lei 8.078/1990), Lei 10.962/2004 (preços),
 * Estatuto da Pessoa Idosa (Lei 10.741/2003) e Lei 10.048/2000 (atendimento prioritário).
 */
export const SAMPLE_QUESTIONS: Record<string, QuizQuestion[]> = {
  "exemplo-golpes-digitais": [
    {
      question:
        "Chegou uma mensagem dizendo que você ganhou um prêmio e precisa clicar num link para receber. O que fazer?",
      options: [
        "Clicar rápido antes que acabe",
        "Mandar para os amigos",
        "Não clicar e apagar a mensagem",
        "Responder com seus dados",
      ],
      correct: 2,
      explanation:
        "Prêmio que você não pediu e link com pressa são sinais de golpe. O link pode roubar seus dados ou instalar programa espião. Na dúvida, procure a empresa pelos canais oficiais.",
    },
    {
      question:
        'Alguém liga dizendo ser do seu banco e pede sua senha para "cancelar uma compra suspeita". O que fazer?',
      options: [
        "Informar a senha",
        "Passar só os últimos números",
        "Confirmar a data de nascimento",
        "Desligar e ligar para o número do cartão",
      ],
      correct: 3,
      explanation:
        "Banco nunca pede senha por telefone, mensagem ou e-mail. Desligue e ligue você mesmo para o número que está no verso do cartão ou no aplicativo oficial.",
    },
    {
      question:
        "Pelo WhatsApp, pedem o código de 6 números que chegou por SMS no seu celular. Pode passar?",
      options: [
        "Nunca: com ele clonam seu WhatsApp",
        "Pode, se for um amigo",
        "Pode, se for de uma loja",
        "Pode, se pedirem com educação",
      ],
      correct: 0,
      explanation:
        "Esse código serve para ativar sua conta em outro aparelho. Quem tem o código toma seu WhatsApp e pede dinheiro aos seus contatos. Ative a verificação em duas etapas.",
    },
    {
      question:
        "Uma loja que você não conhece vende um celular pela metade do preço, só no Pix. Qual o melhor cuidado?",
      options: [
        "Comprar logo, a oferta acaba",
        "Desconfiar e pesquisar a loja antes",
        "Pagar e pedir nota depois",
        "Pedir desconto maior",
      ],
      correct: 1,
      explanation:
        "Preço bom demais e pagamento só por Pix são sinais de loja falsa. Pesquise o CNPJ, a reputação da loja e o endereço antes de comprar.",
    },
    {
      question: "O cadeado ao lado do endereço do site garante que a loja é honesta?",
      options: [
        "Sim, sempre",
        "Só se o site for bonito",
        "Não: só mostra que a conexão é protegida",
        "Sim, se tiver muitas fotos",
      ],
      correct: 2,
      explanation:
        "O cadeado (https) quer dizer que os dados viajam protegidos, mas sites falsos também têm cadeado. Confira o endereço com cuidado e a reputação da loja.",
    },
    {
      question:
        "Você recebeu um boleto por e-mail e o banco que aparece não bate com a empresa. O que fazer?",
      options: [
        "Pagar assim mesmo",
        "Pagar metade",
        "Pagar em outro banco",
        "Conferir com a empresa antes de pagar",
      ],
      correct: 3,
      explanation:
        "No golpe do boleto falso, o código leva o dinheiro para a conta de outra pessoa. Confira o nome do beneficiário no aplicativo do banco antes de confirmar.",
    },
    {
      question: "Mandou um Pix e percebeu que era golpe. Qual a primeira coisa a fazer?",
      options: [
        "Avisar o seu banco o quanto antes",
        "Esperar uns dias",
        "Mandar outro Pix para testar",
        "Apagar o comprovante",
      ],
      correct: 0,
      explanation:
        "Avise o banco na hora e peça o Mecanismo Especial de Devolução (MED) do Pix. Quanto antes, maior a chance de recuperar o dinheiro. Registre também um boletim de ocorrência.",
    },
    {
      question:
        "Um parente manda mensagem de um número novo pedindo dinheiro com urgência. O que fazer?",
      options: [
        "Mandar o dinheiro na hora",
        "Ligar para o número antigo e confirmar",
        "Pedir a senha dele",
        "Mandar metade do valor",
      ],
      correct: 1,
      explanation:
        "No golpe do número novo, alguém se passa por parente usando a foto dele. Confirme por ligação no número que você já conhece antes de mandar qualquer valor.",
    },
    {
      question: "Comprou pela internet e se arrependeu. Quantos dias você tem para desistir?",
      options: ["3 dias", "15 dias", "7 dias", "Não pode desistir"],
      correct: 2,
      explanation:
        "Compras fora da loja física (internet, telefone) podem ser canceladas em até 7 dias depois de receber o produto, com devolução de todo o valor pago (CDC, art. 49).",
    },
    {
      question: "Qual destas senhas é mais segura?",
      options: [
        "123456",
        "Sua data de nascimento",
        "O nome do seu pet",
        "Uma frase longa com números e símbolos",
      ],
      correct: 3,
      explanation:
        "Senhas longas e diferentes para cada serviço são mais difíceis de adivinhar. Evite datas, nomes e sequências. Se puder, ative a verificação em duas etapas.",
    },
    {
      question:
        'Ligaram da "central do cartão" pedindo um Pix de teste para "proteger sua conta". O que fazer?',
      options: [
        "Fazer um Pix pequeno",
        "Passar o número do cartão",
        "Desligar: banco não pede Pix de teste",
        "Pedir para ligarem mais tarde",
      ],
      correct: 2,
      explanation:
        "Nenhum banco pede transferência para testar ou proteger conta. É golpe da falsa central. Desligue e ligue você mesmo para o número do verso do cartão.",
    },
    {
      question: "Antes de confirmar um pagamento por QR code do Pix, o que é importante conferir?",
      options: [
        "O nome de quem vai receber e o valor",
        "A cor do QR code",
        "Se o QR code é grande",
        "Nada, o QR code é sempre seguro",
      ],
      correct: 0,
      explanation:
        "O QR code pode ter sido trocado por um falso. Antes de confirmar, veja na tela o nome do recebedor e o valor. Se não bater com quem você quer pagar, cancele.",
    },
    {
      question:
        'O endereço do site do banco aparece escrito "bancco", com duas letras C. O que isso pode ser?',
      options: [
        "Um erro sem importância",
        "Uma versão nova do site",
        "Um site mais rápido",
        "Um site falso imitando o banco",
      ],
      correct: 3,
      explanation:
        "Golpistas criam endereços quase iguais aos verdadeiros. Use o aplicativo oficial ou digite você mesmo o endereço do banco, sem clicar em links.",
    },
    {
      question:
        "Um perfil de loja numa rede social tem poucos seguidores e só aceita Pix para uma pessoa física. O que pensar?",
      options: [
        "Pagar logo, deve ser promoção",
        "Desconfiar e não pagar antes de pesquisar",
        "Mandar seus documentos",
        "Pedir para pagar em dinheiro vivo",
      ],
      correct: 1,
      explanation:
        "Lojas falsas aparecem e somem rápido. Pesquise o nome da loja, veja reclamações e prefira pagar de um jeito que permita contestar, como o cartão de crédito.",
    },
    {
      question:
        "Uma vaga de emprego pede que você pague uma taxa para ser contratado. O que fazer?",
      options: [
        "Pagar, é normal",
        "Não pagar: é golpe",
        "Pagar só metade",
        "Pedir a taxa em boleto",
      ],
      correct: 1,
      explanation:
        "Empresa séria não cobra para contratar. Vaga que pede taxa de cadastro, curso ou uniforme antes de começar é golpe comum.",
    },
    {
      question:
        "Chegou mensagem dizendo que sua encomenda está retida e você precisa pagar uma taxa pelo link. O que fazer?",
      options: [
        "Pagar pelo link",
        "Responder com seu CPF",
        "Encaminhar para a família",
        "Conferir no site oficial, digitando o endereço",
      ],
      correct: 3,
      explanation:
        "Esse golpe usa o nome de Correios e transportadoras. Não clique: acompanhe a encomenda pelo site ou aplicativo oficial, digitando o endereço você mesmo.",
    },
    {
      question:
        "É seguro entrar no aplicativo do banco usando o Wi-Fi aberto de uma praça ou shopping?",
      options: [
        "Melhor não: use os dados do celular",
        "Sim, sempre",
        "Só à noite",
        "Só se o sinal estiver forte",
      ],
      correct: 0,
      explanation:
        "Redes abertas podem ser vigiadas por outras pessoas. Para banco e compras, prefira os dados móveis do celular ou uma rede de confiança.",
    },
    {
      question: "O que é a verificação em duas etapas, que muitos aplicativos oferecem?",
      options: [
        "Um jeito de pagar parcelado",
        "Um tipo de vírus",
        "Uma proteção a mais além da senha",
        "Uma propaganda do aplicativo",
      ],
      correct: 2,
      explanation:
        "Além da senha, o aplicativo pede um código ou confirmação extra. Mesmo que alguém descubra sua senha, não consegue entrar sem essa segunda etapa.",
    },
    {
      question:
        'Um "técnico do banco" pede para você instalar um aplicativo que deixa ele mexer no seu celular. O que fazer?',
      options: [
        "Instalar para resolver rápido",
        "Instalar e depois apagar",
        "Passar a senha em vez disso",
        "Não instalar e desligar",
      ],
      correct: 3,
      explanation:
        "Esses aplicativos de acesso remoto deixam o golpista controlar seu celular e fazer transferências. Banco não pede isso. Desligue e procure o banco pelos canais oficiais.",
    },
    {
      question:
        "Um site de leilão vende um carro quase novo por um preço muito abaixo do normal. O que fazer?",
      options: [
        "Dar um sinal para garantir",
        "Desconfiar e confirmar se o leiloeiro é registrado",
        "Pagar tudo pelo Pix",
        "Mandar foto dos documentos",
      ],
      correct: 1,
      explanation:
        "Leilões falsos copiam nomes e fotos de leilões verdadeiros. Confira se o leiloeiro está registrado na Junta Comercial do estado e nunca pague com pressa.",
    },
    {
      question:
        "Uma mensagem diz que você tem dinheiro de um processo para receber, mas precisa pagar uma taxa antes. O que fazer?",
      options: [
        "Pagar a taxa",
        "Mandar seus dados bancários",
        "Não pagar e confirmar com o advogado ou o tribunal",
        "Responder com sua senha",
      ],
      correct: 2,
      explanation:
        "É o golpe do falso advogado. Os golpistas usam dados públicos do processo. Confirme direto com seu advogado ou com o tribunal, por um contato que você já conhece.",
    },
    {
      question: "Por que é importante atualizar o celular e os aplicativos?",
      options: [
        "As atualizações corrigem falhas de segurança",
        "Para mudar as cores",
        "Não é importante",
        "Só para ganhar espaço",
      ],
      correct: 0,
      explanation:
        "Muitas atualizações fecham brechas que golpistas usam para invadir aparelhos. Atualize pelo sistema do próprio celular ou pela loja oficial de aplicativos.",
    },
    {
      question:
        'Ligaram do "banco" dizendo que um motoboy vai buscar seu cartão cortado ao meio. O que fazer?',
      options: [
        "Não entregar: banco não busca cartão",
        "Entregar, já que está cortado",
        "Entregar só com a senha",
        "Deixar na portaria",
      ],
      correct: 0,
      explanation:
        "Mesmo cortado, o chip do cartão ainda pode ser usado. Banco nunca manda buscar cartão em casa. Desligue e ligue para o número do verso do cartão.",
    },
    {
      question: "Usar a mesma senha em todos os sites e aplicativos é uma boa ideia?",
      options: [
        "Sim, é mais fácil lembrar",
        "Sim, se a senha for longa",
        "Não: se uma vazar, todas ficam expostas",
        "Tanto faz",
      ],
      correct: 2,
      explanation:
        "Quando um site sofre vazamento, golpistas testam a mesma senha em outros serviços. Use senhas diferentes, principalmente no e-mail e no banco.",
    },
    {
      question: 'Chegou um e-mail inesperado com um anexo chamado "fatura atrasada". O que fazer?',
      options: [
        "Abrir para ver o valor",
        "Não abrir e conferir com a empresa",
        "Encaminhar para os amigos",
        "Responder pedindo explicação",
      ],
      correct: 1,
      explanation:
        "Anexos falsos podem instalar programas que roubam dados. Se tiver dúvida sobre uma conta, entre no site ou aplicativo oficial da empresa.",
    },
    {
      question:
        "Num site de vendas, o vendedor pede para você pagar fora da plataforma, direto para ele. O que acontece?",
      options: [
        "Fica mais seguro",
        "O produto chega mais rápido",
        "Nada muda",
        "Você perde a proteção do site de vendas",
      ],
      correct: 3,
      explanation:
        "A proteção de compra do site só vale para pagamentos feitos dentro dele. Pedir pagamento por fora é um sinal comum de golpe.",
    },
    {
      question:
        "Um investimento promete lucro alto e garantido todo mês, sem nenhum risco. O que isso indica?",
      options: [
        "Ótima oportunidade",
        "Provável golpe ou pirâmide financeira",
        "Investimento do governo",
        "Coisa de banco grande",
      ],
      correct: 1,
      explanation:
        "Não existe lucro alto sem risco. Promessas assim costumam ser pirâmides, que pagam os primeiros com o dinheiro dos novos até quebrar.",
    },
    {
      question:
        "Alguém diz que mandou um Pix por engano para você e pede para devolver numa outra conta. O que fazer?",
      options: [
        "Conferir o extrato e devolver só pela opção de devolução do Pix",
        "Devolver na conta que a pessoa indicar",
        "Devolver em dinheiro vivo",
        "Mandar seus dados para conferirem",
      ],
      correct: 0,
      explanation:
        "Às vezes o dinheiro nem entrou, ou a pessoa pede para outra conta. Confira o extrato e, se o Pix existir, use o botão de devolução do próprio Pix no aplicativo.",
    },
    {
      question:
        'Um "entregador" pede uma foto do seu rosto para confirmar a entrega de um presente. O que fazer?',
      options: [
        "Tirar a foto",
        "Mandar a foto do documento",
        "Dar sua senha",
        "Recusar: a foto pode liberar empréstimos no seu nome",
      ],
      correct: 3,
      explanation:
        "Golpistas usam fotos do rosto para passar pela biometria de bancos e contratar empréstimos. Não tire selfie para desconhecidos nem para confirmar entregas.",
    },
    {
      question:
        'Recebeu um link encurtado de alguém que você não conhece, dizendo "olha essa foto sua". O que fazer?',
      options: [
        "Abrir para ver a foto",
        "Responder perguntando quem é",
        "Não abrir o link",
        "Mandar para um amigo abrir",
      ],
      correct: 2,
      explanation:
        "Mensagens que despertam curiosidade ou medo são iscas comuns. O link pode roubar seus dados ou sua conta. Apague e, se puder, bloqueie o número.",
    },
  ],
  "exemplo-turminha": [
    {
      question: "O brinquedo novo quebrou logo no primeiro dia. O que a família pode fazer?",
      options: [
        "Nada, azar",
        "Jogar fora",
        "Pedir conserto, troca ou dinheiro de volta",
        "Comprar outro igual",
      ],
      correct: 2,
      explanation:
        "Produto com defeito tem garantia por lei. A loja tem até 30 dias para consertar; se não resolver, a família pode pedir outro produto ou o dinheiro de volta.",
    },
    {
      question: "Para que serve a nota fiscal?",
      options: [
        "Para provar a compra",
        "Para desenhar atrás",
        "Para enfeitar a sacola",
        "Para nada",
      ],
      correct: 0,
      explanation:
        "A nota fiscal prova o que foi comprado, onde e quando. Guarde-a: ela ajuda muito na hora de trocar ou consertar um produto.",
    },
    {
      question: "Antes de comer um lanche embalado, o que é bom olhar na embalagem?",
      options: ["A cor da embalagem", "A data de validade", "Se tem brinde", "O tamanho da letra"],
      correct: 1,
      explanation:
        "Alimento vencido pode fazer mal. A data de validade e as informações da embalagem são direitos de quem compra. Produto vencido não pode estar à venda.",
    },
    {
      question: "A propaganda mostrou um carrinho que voa, mas o de verdade não voa. Isso é...",
      options: ["Mágica", "Normal", "Uma brincadeira", "Propaganda enganosa"],
      correct: 3,
      explanation:
        "Propaganda não pode mentir sobre o produto. Quando engana, é propaganda enganosa, e o Código de Defesa do Consumidor proíbe (art. 37).",
    },
    {
      question: "Quem o Procon ajuda?",
      options: [
        "Só os adultos ricos",
        "Só as lojas",
        "Qualquer pessoa que compra ou usa um produto ou serviço",
        "Só quem mora na capital",
      ],
      correct: 2,
      explanation:
        "O Procon ajuda qualquer consumidor: quem compra ou usa produtos e serviços. Crianças também são consumidoras, e quem resolve por elas são os pais ou responsáveis.",
    },
    {
      question: "Que selo um brinquedo vendido no Brasil precisa ter?",
      options: ["Selo de time de futebol", "Selo do Inmetro", "Selo de carta", "Nenhum"],
      correct: 1,
      explanation:
        "O selo do Inmetro mostra que o brinquedo foi testado e é seguro para a idade indicada. Brinquedo sem o selo pode ter peças perigosas.",
    },
    {
      question: "O preço do produto precisa estar à vista na loja?",
      options: ["Só se o cliente pedir", "Não precisa", "Só nas promoções", "Sim, sempre"],
      correct: 3,
      explanation:
        "Toda loja deve mostrar o preço de forma clara, perto do produto. Assim todo mundo sabe quanto vai pagar antes de comprar.",
    },
    {
      question:
        "Propaganda pode se aproveitar de que a criança ainda não entende tudo para convencer a comprar?",
      options: ["Não pode: é propaganda abusiva", "Pode", "Só no Natal", "Pode, se for engraçada"],
      correct: 0,
      explanation:
        "Propaganda que se aproveita da falta de experiência da criança é abusiva e proibida pelo Código de Defesa do Consumidor (art. 37, § 2º).",
    },
    {
      question:
        "Na lanchonete, para levar o lanche, mandam você comprar também um refrigerante. Isso pode?",
      options: ["Pode", "Só se for barato", "Não pode: é venda casada", "Pode, se for combo"],
      correct: 2,
      explanation:
        "Obrigar a comprar uma coisa para levar outra é venda casada, e o Código de Defesa do Consumidor proíbe (art. 39).",
    },
    {
      question: "O que é bom fazer antes de comprar alguma coisa?",
      options: [
        "Comprar o primeiro que vir",
        "Comprar tudo que aparece na TV",
        "Comprar o mais caro",
        "Comparar preços e pensar se precisa",
      ],
      correct: 3,
      explanation:
        "Comparar preços e pensar se você precisa mesmo daquilo ajuda a economizar e a fazer boas escolhas. Isso é ser um consumidor consciente.",
    },
    {
      question: "Quem é consumidor?",
      options: [
        "Só quem é adulto",
        "Só o dono da loja",
        "Quem compra ou usa um produto ou serviço",
        "Só quem tem cartão",
      ],
      correct: 2,
      explanation:
        "Toda pessoa que compra ou usa um produto ou serviço é consumidora. Até quem ganha um presente e usa o brinquedo!",
    },
    {
      question: "Você ganhou dinheiro de presente. O que é uma boa ideia?",
      options: [
        "Guardar uma parte para depois",
        "Gastar tudo na hora",
        "Esconder e esquecer",
        "Emprestar para qualquer um",
      ],
      correct: 0,
      explanation:
        "Guardar um pouco ajuda a juntar dinheiro para algo que você quer muito. Isso se chama poupar.",
    },
    {
      question:
        "O jogo no celular oferece moedas mágicas que custam dinheiro de verdade. O que fazer?",
      options: [
        "Comprar sem avisar",
        "Apertar até funcionar",
        "Pegar o cartão escondido",
        "Pedir permissão a um adulto antes",
      ],
      correct: 3,
      explanation:
        "Compras dentro de jogos usam dinheiro de verdade da família. Sempre pergunte a um adulto antes de comprar qualquer coisa no celular.",
    },
    {
      question: "A embalagem do iogurte está estufada e inchada. O que fazer?",
      options: [
        "Comer rápido",
        "Não comer e avisar um adulto",
        "Dar para o cachorro",
        "Guardar para depois",
      ],
      correct: 1,
      explanation:
        "Embalagem estufada, amassada ou furada pode indicar que o alimento estragou. Mostre para um adulto: dá para trocar na loja.",
    },
    {
      question: "Você pagou o lanche e recebeu o troco. O que é bom fazer?",
      options: [
        "Jogar no bolso sem olhar",
        "Conferir o troco",
        "Deixar no balcão",
        "Dar para o primeiro da fila",
      ],
      correct: 1,
      explanation:
        "Todo mundo pode errar no troco. Conferir na hora evita prejuízo, e é mais fácil resolver ali mesmo.",
    },
    {
      question: 'A caixa do brinquedo diz "não indicado para menores de 3 anos". Por quê?',
      options: [
        "É um brinquedo chato",
        "É muito caro",
        "É só um enfeite",
        "Tem peças pequenas que podem ser engolidas",
      ],
      correct: 3,
      explanation:
        "Peças pequenas podem engasgar crianças pequenas. A idade indicada na embalagem existe para proteger a saúde.",
    },
    {
      question: "O que é diferente entre precisar e querer?",
      options: [
        "Precisar é necessário; querer é vontade",
        "É a mesma coisa",
        "Querer é sempre mais importante",
        "Precisar é só para adultos",
      ],
      correct: 0,
      explanation:
        "Precisamos de comida, roupa e material escolar. Queremos brinquedos e doces. Pensar nisso ajuda a escolher melhor como usar o dinheiro.",
    },
    {
      question: "O mesmo caderno custa R$ 10 numa loja e R$ 7 na outra. O que você descobriu?",
      options: [
        "Que a loja de R$ 10 é melhor",
        "Que caderno não tem preço",
        "Que vale a pena comparar preços",
        "Que os dois são iguais",
      ],
      correct: 2,
      explanation:
        "Comparar preços em lugares diferentes ajuda a economizar. A diferença que sobra pode ir para o cofrinho.",
    },
    {
      question:
        "No vídeo, o youtuber ganha brinquedos de uma marca e fala muito bem deles. Isso é...",
      options: [
        "Só uma opinião sem interesse",
        "Um desenho animado",
        "Uma aula da escola",
        "Propaganda",
      ],
      correct: 3,
      explanation:
        "Quando alguém ganha ou recebe para mostrar um produto, é propaganda, mesmo parecendo uma conversa. Pense antes de pedir aquele brinquedo.",
    },
    {
      question: "O que fazer com a embalagem depois que o produto acaba?",
      options: [
        "Jogar na rua",
        "Separar para a reciclagem",
        "Jogar no rio",
        "Deixar no chão da sala",
      ],
      correct: 1,
      explanation:
        "Separar papel, plástico, metal e vidro ajuda a reciclar e protege a natureza. Isso também faz parte de ser um consumidor consciente.",
    },
    {
      question: 'A loja diz "leve 3, pague 2". Quando vale a pena?',
      options: ["Sempre", "Nunca", "Quando você realmente vai usar os 3", "Só se for de chocolate"],
      correct: 2,
      explanation:
        "Promoção só é boa se você precisa do que está comprando. Levar coisas a mais só porque está barato pode ser desperdício.",
    },
    {
      question: "No almoço, qual é o jeito certo de evitar desperdício?",
      options: [
        "Colocar no prato só o que vai comer",
        "Encher o prato e deixar o resto",
        "Jogar fora o que não gostou sem provar",
        "Pegar comida de todo mundo",
      ],
      correct: 0,
      explanation:
        "Servir aos poucos e repetir se quiser evita jogar comida fora. Comida desperdiçada é dinheiro e trabalho jogados no lixo.",
    },
    {
      question: "Você abriu o brinquedo novo e ele já veio quebrado. O que fazer?",
      options: [
        "Mostrar a um adulto para trocar na loja",
        "Jogar fora",
        "Tentar colar sozinho",
        "Esconder o brinquedo",
      ],
      correct: 0,
      explanation:
        "Produto que vem com defeito pode ser trocado ou consertado. Guarde a caixa e a nota fiscal e peça ajuda a um adulto.",
    },
    {
      question:
        "Um jogo grátis na internet pede seu nome completo, endereço e escola. O que fazer?",
      options: [
        "Preencher tudo",
        "Informar só o endereço",
        "Não informar e avisar um adulto",
        "Mandar uma foto sua",
      ],
      correct: 2,
      explanation:
        "Seus dados pessoais são importantes e precisam ser protegidos. Na internet, não informe nome completo, endereço, escola ou fotos sem um adulto.",
    },
    {
      question: "Na fila do mercado, quem tem prioridade para ser atendido?",
      options: [
        "Quem chegar correndo",
        "Idosos, gestantes e pessoas com deficiência",
        "Quem gritar mais alto",
        "Quem tem mais compras",
      ],
      correct: 1,
      explanation:
        "A lei garante atendimento prioritário para idosos, gestantes, pessoas com deficiência e com crianças de colo. Respeitar a prioridade é cidadania.",
    },
    {
      question:
        'Na embalagem do lanche aparece uma lupa escrito "alto em açúcar". O que ela avisa?',
      options: [
        "Que o alimento é saudável",
        "Que vem brinde",
        "Que está na promoção",
        "Que o alimento tem muito açúcar",
      ],
      correct: 3,
      explanation:
        "A lupa preta na frente da embalagem avisa quando o alimento tem muito açúcar, sal ou gordura. Ela ajuda a escolher lanches mais saudáveis.",
    },
    {
      question: "Saiu do quarto e a luz ficou acesa. O que fazer?",
      options: ["Deixar acesa o dia todo", "Apagar a luz", "Acender as outras também", "Tanto faz"],
      correct: 1,
      explanation:
        "Energia elétrica custa dinheiro e usa recursos da natureza. Apagar a luz e desligar aparelhos que ninguém está usando ajuda a família e o planeta.",
    },
    {
      question: "Estudante tem direito a pagar quanto no ingresso do cinema?",
      options: [
        "Meia-entrada, com a carteirinha",
        "O dobro",
        "Nada, é de graça",
        "O preço inteiro sempre",
      ],
      correct: 0,
      explanation:
        "Estudantes com a carteira estudantil têm direito à meia-entrada em cinemas, teatros, shows e eventos esportivos.",
    },
    {
      question: "Qual é um lugar seguro para guardar o dinheiro que você está juntando?",
      options: [
        "No bolso da calça para lavar",
        "Embaixo do tapete da escola",
        "Com um desconhecido",
        "Num cofrinho ou numa conta com a ajuda de um adulto",
      ],
      correct: 3,
      explanation:
        "Cofrinho em casa ou uma conta com a ajuda dos pais deixam o dinheiro seguro enquanto você junta para algo que quer.",
    },
    {
      question: "O que é bom fazer quando a gente compra alguma coisa e não está satisfeito?",
      options: [
        "Brigar com o vendedor",
        "Desistir sem falar nada",
        "Conversar com a loja, com a ajuda de um adulto",
        "Contar só para os amigos",
      ],
      correct: 2,
      explanation:
        "Falar com a loja é o primeiro passo. Se ela não resolver, os adultos podem procurar o Procon, que ajuda os consumidores.",
    },
  ],
  "exemplo-melhor-idade": [
    {
      question: "Apareceu um empréstimo na sua conta que você não pediu. O que fazer?",
      options: [
        "Gastar o dinheiro",
        "Não usar e procurar o banco ou o Procon",
        "Ignorar",
        "Devolver por Pix para quem ligar",
      ],
      correct: 1,
      explanation:
        "Não mexa no dinheiro. Procure o banco por escrito pedindo o cancelamento e, se não resolver, o Procon. Serviço não pedido não pode ser cobrado.",
    },
    {
      question:
        'Alguém liga dizendo ser do INSS e pede seus dados e senha para "atualizar o benefício". O que fazer?',
      options: [
        "Passar os dados",
        "Passar só o CPF",
        "Desligar: o INSS não pede senha por telefone",
        "Pedir para ligarem mais tarde",
      ],
      correct: 2,
      explanation:
        "O INSS não liga pedindo senha nem dados bancários. Em caso de dúvida, procure o INSS pelo telefone 135 ou pelo aplicativo Meu INSS.",
    },
    {
      question:
        "Pessoas com 60 anos ou mais têm direito a atendimento prioritário em bancos e lojas?",
      options: ["Sim", "Não", "Só com hora marcada", "Só no primeiro dia do mês"],
      correct: 0,
      explanation:
        "Sim. A lei garante atendimento prioritário a pessoas com 60 anos ou mais (Lei 10.048/2000 e Estatuto da Pessoa Idosa).",
    },
    {
      question: "O plano de saúde pode aumentar a mensalidade só porque a pessoa fez 60 anos?",
      options: [
        "Pode, é normal",
        "Pode, se avisar",
        "Pode, se for pouco",
        "Não: a lei proíbe cobrar mais pela idade",
      ],
      correct: 3,
      explanation:
        "O Estatuto da Pessoa Idosa proíbe cobrar valores diferentes nos planos de saúde por causa da idade (art. 15, § 3º). Reajuste estranho pode ser levado ao Procon.",
    },
    {
      question: "Você pagou uma conta cobrada por engano. O que a lei garante?",
      options: [
        "Nada",
        "Devolução em dobro do que pagou a mais",
        "Só um desconto",
        "Só a metade de volta",
      ],
      correct: 1,
      explanation:
        "Quem paga cobrança indevida tem direito a receber de volta o dobro do valor pago a mais, com correção, salvo engano justificável (CDC, art. 42).",
    },
    {
      question:
        "O banco disse que só libera o empréstimo se você fizer também um seguro. Isso pode?",
      options: [
        "Pode",
        "Só se o seguro for barato",
        "Não: é venda casada",
        "Pode, se o gerente pedir",
      ],
      correct: 2,
      explanation:
        "Condicionar um serviço à compra de outro é venda casada, proibida pelo Código de Defesa do Consumidor (art. 39).",
    },
    {
      question: "Comprou um produto por telefone e se arrependeu. Pode desistir?",
      options: [
        "Sim, em até 7 dias depois de receber",
        "Não",
        "Só com multa",
        "Só se o produto quebrar",
      ],
      correct: 0,
      explanation:
        "Compras fora da loja, como por telefone ou internet, podem ser canceladas em até 7 dias depois de receber, com devolução de todo o valor (CDC, art. 49).",
    },
    {
      question: "Recebem muitas ligações oferecendo empréstimo. Existe um jeito de bloquear?",
      options: [
        "Não existe",
        "Só trocando de número",
        "Só desligando o telefone",
        "Sim: cadastrando o número no site Não Me Perturbe",
      ],
      correct: 3,
      explanation:
        "No site naomeperturbe.com.br você bloqueia ligações de oferta de empréstimo consignado e de empresas de telefonia. É gratuito.",
    },
    {
      question:
        "Um vendedor bate à porta e insiste para você assinar um contrato na hora. O que fazer?",
      options: [
        "Assinar para ele ir embora",
        "Ler com calma e não assinar com pressa",
        "Assinar sem ler",
        "Assinar e ler depois",
      ],
      correct: 1,
      explanation:
        "Você tem direito a ler e entender o contrato antes de assinar. Pressa é sinal de alerta. Peça uma cópia e mostre a alguém de confiança.",
    },
    {
      question: "Chegou em casa um cartão de crédito que você não pediu. O que a lei diz?",
      options: [
        "Você tem que pagar a anuidade",
        "Precisa devolver pagando o frete",
        "Produto não pedido é amostra grátis",
        "Tem que usar pelo menos uma vez",
      ],
      correct: 2,
      explanation:
        "Produto ou serviço enviado sem pedido é considerado amostra grátis, sem obrigação de pagar (CDC, art. 39, parágrafo único). Peça o cancelamento por escrito.",
    },
    {
      question:
        "Antes de contratar um empréstimo, o que é mais importante comparar entre os bancos?",
      options: [
        "A cor do cartão",
        "A simpatia do vendedor",
        "O Custo Efetivo Total (CET)",
        "O brinde oferecido",
      ],
      correct: 2,
      explanation:
        "O CET soma juros, tarifas e seguros. É o número que mostra quanto o empréstimo custa de verdade. O banco é obrigado a informar.",
    },
    {
      question: "Pessoas com 65 anos ou mais pagam passagem no ônibus urbano?",
      options: [
        "Não, têm direito à gratuidade",
        "Sim, o preço inteiro",
        "Sim, metade do preço",
        "Só nos fins de semana",
      ],
      correct: 0,
      explanation:
        "O Estatuto da Pessoa Idosa garante transporte coletivo urbano gratuito a partir dos 65 anos. Basta mostrar um documento com foto.",
    },
    {
      question:
        "Os estacionamentos públicos e privados precisam reservar vagas para pessoas idosas?",
      options: [
        "Não precisam",
        "Só os de hospital",
        "Só se tiver vaga sobrando",
        "Sim, 5% das vagas",
      ],
      correct: 3,
      explanation:
        "O Estatuto da Pessoa Idosa reserva 5% das vagas para pessoas com 60 anos ou mais, em local de fácil acesso. Use a credencial no painel do carro.",
    },
    {
      question: "A partir dos 60 anos, quanto a pessoa paga em eventos culturais e de lazer?",
      options: ["O preço inteiro", "Metade do preço", "O dobro", "Nada"],
      correct: 1,
      explanation:
        "O Estatuto da Pessoa Idosa garante desconto de pelo menos 50% em ingressos de eventos artísticos, culturais, esportivos e de lazer.",
    },
    {
      question: "Existe conta em banco com serviços básicos sem cobrança de tarifa?",
      options: [
        "Não, toda conta é paga",
        "Sim, os serviços essenciais são gratuitos",
        "Só para quem tem muito dinheiro",
        "Só no primeiro mês",
      ],
      correct: 1,
      explanation:
        "Os bancos devem oferecer serviços essenciais sem tarifa, como cartão de débito e alguns saques e extratos por mês. Peça ao banco para conferir seu pacote.",
    },
    {
      question:
        'Um homem diz ser funcionário da companhia de luz e quer entrar para "fazer uma revisão". O que fazer?',
      options: [
        "Deixar entrar logo",
        "Pagar a revisão adiantado",
        "Entregar a conta de luz",
        "Pedir identificação e confirmar com a empresa antes",
      ],
      correct: 3,
      explanation:
        "Golpistas se passam por funcionários para entrar nas casas. Peça o crachá e ligue para a empresa pelo número da conta antes de abrir a porta.",
    },
    {
      question: 'Alguém pede para você assinar um papel em branco "para adiantar". O que fazer?',
      options: [
        "Nunca assinar papel em branco",
        "Assinar, se for de confiança",
        "Assinar só a última folha",
        "Assinar e pedir cópia depois",
      ],
      correct: 0,
      explanation:
        "Um papel em branco assinado pode virar contrato, procuração ou empréstimo. Só assine depois de ler tudo, com calma, e de preferência com alguém de confiança.",
    },
    {
      question: "O remédio genérico funciona como o de marca?",
      options: [
        "Não, é mais fraco",
        "Só serve para crianças",
        "Sim, tem o mesmo princípio ativo e é testado",
        "Depende da cor da caixa",
      ],
      correct: 2,
      explanation:
        "O genérico tem o mesmo princípio ativo, dose e efeito do remédio de referência e passa por testes. Costuma ser mais barato. Pergunte ao farmacêutico.",
    },
    {
      question: "A letra do contrato é tão pequena que mal dá para ler. O que a lei diz?",
      options: [
        "Letra pequena é permitida",
        "Só o título precisa ser legível",
        "Não existe regra",
        "O contrato precisa ter letra legível, no mínimo tamanho 12",
      ],
      correct: 3,
      explanation:
        "O Código de Defesa do Consumidor exige contratos claros, com letra de tamanho não inferior a 12. Peça explicação e uma cópia antes de assinar.",
    },
    {
      question:
        'Chegou mensagem com link para "fazer a prova de vida do INSS e não perder o benefício". O que fazer?',
      options: [
        "Clicar e preencher",
        "Não clicar e conferir no Meu INSS ou pelo 135",
        "Mandar foto do documento",
        "Pagar uma taxa",
      ],
      correct: 1,
      explanation:
        "O INSS não manda link por mensagem. A prova de vida hoje é feita, na maioria das vezes, sem você precisar fazer nada. Na dúvida, use o aplicativo Meu INSS ou ligue 135.",
    },
    {
      question: "A loja pode dar um preço menor para quem paga à vista em dinheiro?",
      options: [
        "Não, é proibido",
        "Só em dezembro",
        "Sim, pode dar desconto à vista",
        "Só para quem é cliente antigo",
      ],
      correct: 2,
      explanation:
        "Desde 2017 a lei permite preços diferentes conforme a forma de pagamento. Vale a pena perguntar se tem desconto à vista.",
    },
    {
      question: "Ao resolver algo por telefone com uma empresa, o que é importante anotar?",
      options: [
        "O número de protocolo",
        "O nome da música de espera",
        "A hora que desligou",
        "Nada",
      ],
      correct: 0,
      explanation:
        "O protocolo é a prova de que você reclamou ou pediu algo. A empresa é obrigada a informar o número. Anote junto com a data.",
    },
    {
      question:
        "No atendimento por telefone de uma empresa, você tem direito de falar com uma pessoa?",
      options: [
        "Sim, deve haver opção de falar com um atendente",
        "Não, só com a gravação",
        "Só se pagar",
        "Só pela internet",
      ],
      correct: 0,
      explanation:
        "As regras do atendimento ao consumidor (SAC) garantem a opção de falar com um atendente humano, além do menu automático.",
    },
    {
      question:
        "Contratou um serviço por telefone. Para cancelar, a empresa pode exigir que você vá até a loja?",
      options: [
        "Sim, sempre",
        "Só com advogado",
        "Não, dá para cancelar pelo mesmo canal",
        "Só depois de um ano",
      ],
      correct: 2,
      explanation:
        "As regras do SAC garantem que o cancelamento possa ser pedido pelo mesmo canal usado na contratação, como o telefone ou a internet.",
    },
    {
      question: "A farmácia pode vender o remédio por um preço acima do máximo permitido?",
      options: [
        "Pode, o preço é livre",
        "Não, existe um preço máximo que deve ser respeitado",
        "Pode, se o remédio for caro",
        "Só em feriado",
      ],
      correct: 1,
      explanation:
        "Os remédios têm preço máximo definido por um órgão do governo (CMED). A farmácia deve ter a lista de preços para consulta.",
    },
    {
      question: "Pagar só o valor mínimo da fatura do cartão de crédito é uma boa ideia?",
      options: [
        "Sim, é o melhor jeito",
        "Sim, porque não tem juros",
        "Tanto faz",
        "Não, os juros do restante são muito altos",
      ],
      correct: 3,
      explanation:
        "O que sobra da fatura entra no crédito rotativo, um dos juros mais altos que existem. Se não der para pagar tudo, converse com o banco sobre parcelar.",
    },
    {
      question: "Entre as pessoas idosas, quem tem prioridade especial no atendimento?",
      options: [
        "Quem chegou primeiro",
        "Quem tem 80 anos ou mais",
        "Quem tem 60 anos",
        "Quem paga mais",
      ],
      correct: 1,
      explanation:
        "Desde 2017, pessoas com 80 anos ou mais têm prioridade especial, à frente das demais pessoas idosas, no atendimento.",
    },
    {
      question: "A empresa não resolveu seu problema. Onde mais você pode reclamar?",
      options: [
        "No Procon ou no site consumidor.gov.br",
        "Em lugar nenhum",
        "Só na televisão",
        "Só no cartório",
      ],
      correct: 0,
      explanation:
        "O Procon atende o consumidor e pode chamar a empresa para resolver. O site consumidor.gov.br, do governo, também recebe reclamações de graça.",
    },
    {
      question:
        "Na rua, alguém oferece dividir um prêmio se você sacar um dinheiro como garantia. O que é isso?",
      options: [
        "Sorte grande",
        "Ajuda de um desconhecido",
        "Promoção de banco",
        "Golpe: não saque nem entregue nada",
      ],
      correct: 3,
      explanation:
        "É o golpe do bilhete premiado, que costuma escolher pessoas idosas. Não saque dinheiro nem entregue cartões a desconhecidos. Procure um policial ou o banco.",
    },
    {
      question: "O neto pediu ajuda para usar o aplicativo do banco. Qual cuidado é importante?",
      options: [
        "Anotar a senha no celular",
        "Usar a data de nascimento como senha",
        "Não passar a senha para outras pessoas",
        "Emprestar o celular desbloqueado",
      ],
      correct: 2,
      explanation:
        "A senha é pessoal. Peça ajuda para aprender, mas digite você mesmo e troque a senha se alguém ficou sabendo. Evite datas fáceis de adivinhar.",
    },
  ],
  "exemplo-consumidor": [
    {
      question:
        "Qual é o prazo de garantia legal para reclamar de defeito em um produto durável, como uma geladeira?",
      options: ["30 dias", "1 ano", "90 dias", "7 dias"],
      correct: 2,
      explanation:
        "Para produtos duráveis o prazo é de 90 dias; para não duráveis, como alimentos, 30 dias (CDC, art. 26). A garantia do fabricante vem além disso.",
    },
    {
      question:
        "O produto com defeito foi para o conserto e não ficou pronto em 30 dias. O que você pode exigir?",
      options: [
        "Esperar mais 30 dias",
        "Nada",
        "Só o conserto de novo",
        "Troca, dinheiro de volta ou abatimento no preço",
      ],
      correct: 3,
      explanation:
        "Se o defeito não for resolvido em 30 dias, você escolhe: outro produto igual, o dinheiro de volta corrigido ou um abatimento proporcional no preço (CDC, art. 18).",
    },
    {
      question: "O preço na prateleira é menor que o cobrado no caixa. Quanto você paga?",
      options: ["O menor preço", "O do caixa", "A média dos dois", "O maior preço"],
      correct: 0,
      explanation:
        "Quando há dois preços diferentes para o mesmo produto, o consumidor paga o menor (Lei 10.962/2004, art. 5º).",
    },
    {
      question:
        "A loja física é obrigada a trocar uma roupa sem defeito só porque você não gostou?",
      options: [
        "Sim, sempre",
        "Não, a não ser que tenha prometido",
        "Sim, em 7 dias",
        "Sim, com a nota fiscal",
      ],
      correct: 1,
      explanation:
        "Troca por gosto, cor ou tamanho na loja física não é obrigatória. Mas, se a loja prometeu trocar, tem que cumprir. O prazo de 7 dias vale para compras fora da loja.",
    },
    {
      question:
        "Por quanto tempo seu nome pode ficar em cadastro de devedores por uma mesma dívida?",
      options: ["Para sempre", "10 anos", "No máximo 5 anos", "Até pagar"],
      correct: 2,
      explanation:
        "Informações negativas podem ficar no cadastro por no máximo 5 anos (CDC, art. 43, § 1º). E você deve ser avisado por escrito antes de entrar no cadastro.",
    },
    {
      question: "Um cobrador ameaça contar a dívida para seus vizinhos. Isso pode?",
      options: [
        "Pode",
        "Só se a dívida for alta",
        "Pode, se avisar antes",
        "Não: cobrança não pode expor nem ameaçar",
      ],
      correct: 3,
      explanation:
        "Na cobrança de dívidas, o consumidor não pode ser exposto ao ridículo nem sofrer ameaça ou constrangimento (CDC, art. 42).",
    },
    {
      question: "O que é venda casada?",
      options: [
        "Condicionar a venda de um produto à compra de outro",
        "Comprar dois produtos com desconto",
        "Vender para casais",
        "Vender em parcelas",
      ],
      correct: 0,
      explanation:
        "Venda casada é exigir que o consumidor compre um produto ou serviço para conseguir outro. É prática abusiva proibida (CDC, art. 39, I).",
    },
    {
      question: "Propaganda enganosa é quando...",
      options: [
        "A propaganda é muito longa",
        "A informação induz o consumidor ao erro",
        "O produto é caro",
        "A propaganda passa de madrugada",
      ],
      correct: 1,
      explanation:
        "É enganosa a propaganda com informação falsa, ou que omite dado importante, e leva o consumidor ao erro sobre o produto ou serviço (CDC, art. 37).",
    },
    {
      question:
        "Comprou pela internet e desistiu dentro de 7 dias. Quem paga o frete de devolução?",
      options: [
        "Você",
        "Divide meio a meio",
        "A loja: a devolução deve ser integral",
        "Os Correios",
      ],
      correct: 2,
      explanation:
        "No direito de arrependimento, os valores pagos são devolvidos de forma integral e atualizada (CDC, art. 49). O consumidor não deve arcar com o frete.",
    },
    {
      question: "A oferta anunciada (em panfleto, site ou TV) obriga a loja a cumpri-la?",
      options: [
        "Não, é só propaganda",
        "Só se tiver estoque de sobra",
        "Só no primeiro dia",
        "Sim, a oferta obriga",
      ],
      correct: 3,
      explanation:
        "Toda informação ou oferta suficientemente precisa obriga quem a anunciou (CDC, art. 30). Se a loja recusar, você pode exigir o cumprimento ou outra opção do art. 35.",
    },
    {
      question:
        "O defeito de um produto só apareceu meses depois da compra (vício oculto). Quando começa o prazo para reclamar?",
      options: [
        "No dia da compra",
        "Na data da fabricação",
        "Quando o defeito aparece",
        "Não existe prazo",
      ],
      correct: 2,
      explanation:
        "No vício oculto, o prazo de 30 dias (não duráveis) ou 90 dias (duráveis) começa a contar quando o defeito fica evidente (CDC, art. 26, §3º).",
    },
    {
      question: "O que é um recall?",
      options: [
        "Chamado do fabricante para corrigir um defeito de segurança, de graça",
        "Uma promoção de troca",
        "Um tipo de garantia paga",
        "Uma multa do governo",
      ],
      correct: 0,
      explanation:
        "Quando descobre um defeito perigoso, o fornecedor deve avisar e corrigir sem custo para o consumidor. Atenda ao recall mesmo se o produto parecer bom.",
    },
    {
      question: "A oficina pode fazer o conserto sem aprovar o valor com você antes?",
      options: [
        "Pode, e cobra depois",
        "Pode, se for urgente",
        "Só se for caro",
        "Não, precisa dar orçamento prévio",
      ],
      correct: 3,
      explanation:
        "O CDC exige orçamento prévio com valor, materiais e prazo. Aprovado, ele vale por 10 dias, e o serviço só começa com a sua autorização (art. 40).",
    },
    {
      question: "A loja não entregou o produto no prazo combinado. O que você pode fazer?",
      options: [
        "Só esperar",
        "Exigir a entrega, aceitar outro produto ou cancelar com devolução",
        "Pagar de novo",
        "Nada, prazo é só uma estimativa",
      ],
      correct: 1,
      explanation:
        "A entrega no prazo faz parte da oferta. Se não cumprir, você escolhe entre exigir o cumprimento, aceitar outro produto equivalente ou cancelar e receber o dinheiro de volta (art. 35).",
    },
    {
      question:
        "Para comprar a TV, o vendedor diz que a garantia estendida é obrigatória. Isso pode?",
      options: [
        "Sim, sempre",
        "Não, ela é opcional",
        "Só em produto importado",
        "Só na liquidação",
      ],
      correct: 1,
      explanation:
        "A garantia estendida é um seguro opcional. Condicionar a venda a ela é venda casada, proibida pelo CDC. A garantia legal já vem com o produto, de graça.",
    },
    {
      question:
        'O bar cobra uma "consumação mínima" mesmo de quem consumir menos. Isso é permitido?',
      options: [
        "Sim, é comum",
        "Só nos fins de semana",
        "Só se avisar na porta",
        "Não, é prática abusiva",
      ],
      correct: 3,
      explanation:
        "Obrigar o cliente a gastar um valor mínimo é considerado prática abusiva pelos órgãos de defesa do consumidor. Você paga o que consumir.",
    },
    {
      question: "A taxa de serviço de 10% no restaurante é obrigatória?",
      options: ["Não, é opcional", "Sim, por lei", "Só no almoço", "Só se a comida demorar"],
      correct: 0,
      explanation:
        "Os 10% são uma sugestão de gorjeta. O cliente pode pagar ou não, e o valor deve vir destacado na conta.",
    },
    {
      question: "Perdeu a comanda da boate. Podem cobrar uma multa fixa e alta por isso?",
      options: [
        "Sim, sempre",
        "Sim, se estiver escrito",
        "Não, a multa por perda de comanda é abusiva",
        "Só depois da meia-noite",
      ],
      correct: 2,
      explanation:
        "Controlar o consumo é responsabilidade do estabelecimento. Cobrar multa fixa por perda de comanda é considerado abusivo; ele deve provar o que você consumiu.",
    },
    {
      question:
        "Antes de colocar seu nome num cadastro de devedores, a empresa que cuida do cadastro precisa…",
      options: [
        "Ligar para seus vizinhos",
        "Nada, pode incluir direto",
        "Avisar só depois",
        "Avisar você por escrito",
      ],
      correct: 3,
      explanation:
        "O CDC exige comunicação por escrito antes da inclusão do nome em cadastros como SPC e Serasa (art. 43, §2º). Assim você pode pagar ou contestar.",
    },
    {
      question: "Você quitou a dívida. Em quanto tempo o nome deve sair do cadastro de devedores?",
      options: ["Em 1 ano", "Em até 5 dias úteis", "Em 5 anos", "Só se você pedir na justiça"],
      correct: 1,
      explanation:
        "O Superior Tribunal de Justiça entende que o credor deve pedir a retirada do nome em até 5 dias úteis depois do pagamento (Súmula 548).",
    },
    {
      question: "Na compra parcelada, o que a loja é obrigada a informar?",
      options: [
        "Só o valor da parcela",
        "Só o nome do banco",
        "Juros, número de parcelas e o total a pagar",
        "Nada",
      ],
      correct: 2,
      explanation:
        "O CDC exige informação clara sobre preço à vista, juros, acréscimos, número e periodicidade das parcelas e o valor total a prazo (art. 52).",
    },
    {
      question: "Comprou um carro usado numa revenda. Existe garantia?",
      options: [
        "Sim, garantia legal de 90 dias",
        "Não, usado não tem garantia",
        "Só se pagar à parte",
        "Só para carro zero",
      ],
      correct: 0,
      explanation:
        "Produto usado também é durável e tem garantia legal de 90 dias para defeitos. A revenda responde pelos vícios do veículo.",
    },
    {
      question: 'A empresa pode cobrar uma "taxa de emissão de boleto"?',
      options: [
        "Não, é considerada abusiva",
        "Sim, sempre",
        "Só no primeiro boleto",
        "Só se o boleto for impresso",
      ],
      correct: 0,
      explanation:
        "Emitir o boleto é custo da própria empresa para receber. Repassar essa taxa ao consumidor é considerado abusivo pelos órgãos de defesa do consumidor.",
    },
    {
      question:
        "Quer cancelar o plano do celular antes do fim da fidelidade. Como deve ser a multa?",
      options: [
        "O valor total do contrato",
        "O dobro da mensalidade",
        "Proporcional ao tempo que falta",
        "Não pode cancelar",
      ],
      correct: 2,
      explanation:
        "Pelas regras da Anatel, a multa por quebra de fidelidade deve ser proporcional ao período que ainda falta cumprir.",
    },
    {
      question:
        "A agência cancelou o pacote de viagem que você já tinha pago. O que você pode exigir?",
      options: [
        "Só metade do valor",
        "A devolução integral do valor",
        "Um crédito que você não pediu",
        "Nada",
      ],
      correct: 1,
      explanation:
        "Se quem cancela é a empresa, o consumidor tem direito ao dinheiro de volta, corrigido, ou a outra opção que aceite de livre vontade.",
    },
    {
      question:
        "A companhia aérea extraviou sua mala num voo dentro do Brasil. Em quanto tempo deve devolvê-la?",
      options: ["Em até 6 meses", "Em até 1 ano", "Não tem prazo", "Em até 7 dias"],
      correct: 3,
      explanation:
        "Pelas regras da ANAC, a mala deve ser devolvida em até 7 dias em voos nacionais (21 dias nos internacionais). Depois disso, a empresa deve indenizar.",
    },
    {
      question: "O carro foi furtado no estacionamento do mercado. O mercado responde?",
      options: [
        "Não, a placa diz que não se responsabiliza",
        "Sim, responde pelo dano",
        "Só se for pago",
        "Só se for de noite",
      ],
      correct: 1,
      explanation:
        "O estabelecimento que oferece estacionamento responde por danos e furtos de veículos ali (Súmula 130 do STJ), mesmo com placa dizendo o contrário.",
    },
    {
      question: "A loja diz que só aceita cartão em compras acima de R$ 20. Isso é permitido?",
      options: [
        "Não, exigir valor mínimo é prática abusiva",
        "Sim, é regra da loja",
        "Só no cartão de débito",
        "Só em feriado",
      ],
      correct: 0,
      explanation:
        "Se a loja aceita cartão, não pode impor valor mínimo para usá-lo. Os órgãos de defesa do consumidor consideram essa exigência abusiva.",
    },
    {
      question: "O show foi cancelado pelo organizador. O que acontece com o ingresso?",
      options: [
        "Perde o valor",
        "Recebe só metade",
        "Só ganha um brinde",
        "Você tem direito ao reembolso integral",
      ],
      correct: 3,
      explanation:
        "Se o evento é cancelado, o consumidor tem direito à devolução do valor pago, incluindo taxas. Guarde o comprovante da compra.",
    },
    {
      question:
        "Um produto essencial, como a geladeira, deu defeito. É obrigatório esperar 30 dias de conserto?",
      options: [
        "Sim, sempre 30 dias",
        "Sim, 90 dias",
        "Não, pode exigir troca ou dinheiro de volta logo",
        "Só se a loja aceitar",
      ],
      correct: 2,
      explanation:
        "Quando o produto é essencial, o consumidor pode exigir de imediato a troca, o dinheiro de volta ou o abatimento, sem esperar o prazo de conserto (CDC, art. 18, §3º).",
    },
  ],
};
