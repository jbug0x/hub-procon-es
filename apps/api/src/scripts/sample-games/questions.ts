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
  ],
};
