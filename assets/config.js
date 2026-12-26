// Configuração das landing pages do SETZ. É o único arquivo a preencher antes de publicar.
// Carregue ANTES de site.js: <script src="../assets/config.js" defer></script>
window.SETZ_CONFIG = {
  // Endereço https que recebe o formulário de demonstração (POST em JSON).
  // É SECRETO: quem tem o endereço consegue criar contatos no SETZ. Não cole em conversa,
  // documento, print nem repositório público. Se vazar, gere outro no sistema e troque aqui.
  // Depois de publicado ele fica visível no código da página; por isso não reaproveite o endereço em outro lugar.
  // Vazio: o formulário abre, confere os campos e avisa que o envio não foi ligado. Nada sai da página.
  captura: '',

  // Número do WhatsApp com código do país e DDD, por exemplo 55 + DDD + número. Pode ter máscara.
  // Vazio: todo elemento com data-whatsapp some da página.
  whatsapp: '',

  // Texto que já aparece escrito quando a pessoa abre o WhatsApp.
  mensagemWhatsapp: 'Olá, quero conhecer o SETZ.',

  // Endereço do sistema, usado nos links com data-entrar. Precisa ser https.
  entrar: 'https://setz-principal.vercel.app',
};
