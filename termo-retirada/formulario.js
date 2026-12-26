/* ==========================================================================
   TERMO DE RETIRADA — campos, regras e conteúdo do PDF
   Depende de: assets/logo-base64.js, comum/formulario.js e comum/pdf.js
   ========================================================================== */

/**
 * SCHEMA: Matriz de configuração que define a estrutura visual e os campos do formulário.
 * Estrutura de cada item: [Título do Grupo, [Campos...]]
 * Estrutura de cada campo: [id, label, tipo, classe_css, opcoes_select]
 */
const SCHEMA = [
  ['Identificação', [
    ['pedido', 'Nº do pedido'],
    ['emissao', 'Data de emissão', 'date']
  ]],
  ['2. Cliente — titular da nota fiscal (outorgante)', [
    ['cliente', 'Cliente (razão social / nome)', 'text', 'full'],
    ['doc', 'CNPJ / CPF'],
    ['nfe', 'NF-e Nº'],
    ['orc', 'Orçamento Nº'],
    ['valor', 'Valor total da nota fiscal (R$)'],
    ['forma_pgto', 'Plano de pagamento', 'select', '', ['A VISTA', 'BOLETO', 'CARTÃO DE CRÉDITO']],
    ['prazo', 'Prazo']
  ]],
  ['3. Representante autorizado à retirada (outorgado)', [
    ['rep', 'Nome completo', 'text', 'full'],
    ['repcpf', 'CPF'],
    ['rca', 'Cód. RCA'],
    ['placa', 'Veículo — placa']
  ]],
  ['4. Retirada', [
    ['dret', 'Data da retirada', 'date'],
    ['hret', 'Hora', 'time'],
    ['local', 'Local / doca (CD Alça Viária)', 'text', 'full']
  ]],
  ['Confirmação por WhatsApp (opcional)', [
    ['zap', 'WhatsApp / contato do cadastro'],
    ['zapdh', 'Data / hora da confirmação', 'datetime-local']
  ]]
];

/**
 * REQ: Array contendo a lista de IDs de campos cujo preenchimento é obrigatório.
 */
const REQ = [
  'pedido', 'emissao', 'cliente', 'doc', 'orc', 
  'valor', 'forma_pgto', 'rep', 'repcpf', 'dret'
];

/** Monta o PDF a partir dos dados do formulário */
function buildTermo(scale, logoBase64) {
  const pdf = createPDF(scale);

  pdf.header(
    logoBase64,
    'DOCUMENTO DE CONTROLE COMERCIAL / LOGÍSTICO',
    'Preenchimento digital · Confirmação por gov.br ou WhatsApp'
  );
  pdf.title('TERMO DE AUTORIZAÇÃO PARA RETIRADA DE MERCADORIA', 'CONFIRMAÇÃO DO CLIENTE · CD ALÇA VIÁRIA');

  pdf.grid([['Nº DO PEDIDO', getValue('pedido')], ['DATA DE EMISSÃO', formatDate(getValue('emissao'))]]);
  pdf.space(1.8);

  pdf.bar('1. DA DISTRIBUIDORA (EMITENTE / DEPOSITÁRIA)');
  pdf.space(0.8);
  pdf.paragraph('SÃO PAULO DISTRIBUIDORA DE MATERIAIS DE CONSTRUÇÃO LTDA (DISTRIBUIDORA SÃO PAULO — O ATACADO DA CONSTRUÇÃO), inscrita no CNPJ/MF sob o nº 13.424.484/0001-48, com Centro de Distribuição situado na Alça Viária, Marituba/PA (“CD Alça Viária”), responsável pela guarda e liberação da mercadoria.');

  pdf.bar('2. DO CLIENTE — TITULAR DA NOTA FISCAL (OUTORGANTE)');
  pdf.grid([
    ['CLIENTE (RAZÃO SOCIAL / NOME)', getValue('cliente'), 2.6],
    ['CNPJ / CPF', getValue('doc'), 1.5],
    ['NF-e Nº', getValue('nfe'), 1.1],
    ['ORÇAMENTO Nº', getValue('orc'), 1.1]
  ]);

  const formaPgtoVal = getValue('forma_pgto');
  const prazoVal = getValue('prazo');
  const textoPagamento = prazoVal ? `${formaPgtoVal} — ${prazoVal}` : formaPgtoVal;

  pdf.grid([
    ['VALOR TOTAL DA NOTA FISCAL (R$)', getValue('valor')],
    ['FORMA DE PAGAMENTO / PRAZO', textoPagamento]
  ]);
  pdf.space(1.8);

  pdf.bar('3. DO REPRESENTANTE AUTORIZADO À RETIRADA (OUTORGADO)');
  pdf.grid([
    ['NOME COMPLETO', getValue('rep'), 2.8],
    ['CPF', getValue('repcpf'), 1.5],
    ['CÓD. RCA', getValue('rca'), 1],
    ['VEÍCULO — PLACA', getValue('placa'), 1.3]
  ]);
  pdf.space(1.8);

  pdf.bar('4. DO OBJETO E DA FINALIDADE');
  pdf.space(0.8);
  pdf.paragraph('O CLIENTE acima identificado AUTORIZA o representante a retirar, junto ao CD Alça Viária da Distribuidora São Paulo, a mercadoria referente à NF-e de sua titularidade, para posterior entrega. A confirmação do cliente ocorre por uma de duas formas de validação — assinatura eletrônica (gov.br) ou contato direto por WhatsApp —, assegurando o consentimento expresso do cliente e prevenindo a utilização indevida de seu cadastro.');
  
  pdf.grid([
    ['DATA DA RETIRADA', formatDate(getValue('dret')), 1.2],
    ['HORA', getValue('hret'), 0.8],
    ['LOCAL / DOCA (CD ALÇA VIÁRIA)', getValue('local'), 2]
  ]);
  pdf.space(1.8);

  pdf.bar('5. DA FUNDAMENTAÇÃO LEGAL E DA ASSINATURA ELETRÔNICA (GOV.BR)');
  pdf.space(0.8);
  pdf.paragraph('a) A circulação e o transporte da mercadoria estão acobertados pela NF-e e pelo respectivo DANFE (Ajuste SINIEF nº 07/2005 e RICMS/PA).', 8.5, 1.0);
  pdf.paragraph('b) A autorização configura mandato do cliente ao representante para retirada e entrega, nos termos dos arts. 653 e seguintes da Lei nº 10.406/2002 (Código Civil).', 8.5, 1.0);
  pdf.paragraph('c) A confirmação por assinatura eletrônica avançada gov.br tem validade jurídica (Lei nº 14.063/2020), é verificável em validar.iti.gov.br e consta somente na via digital; a via impressa é cópia para arquivo.', 8.5, 1.8);

  pdf.bar('6. DAS RESPONSABILIDADES E DA VALIDADE');
  pdf.space(0.8);
  pdf.paragraph('a) A Distribuidora São Paulo somente libera a retirada mediante este termo confirmado pelo cliente (gov.br ou WhatsApp), prevenindo utilização indevida de cadastro.', 8.5, 1.0);
  pdf.paragraph('b) Efetuada a retirada, o representante assume a guarda e o transporte, respondendo por avarias e extravio até a entrega ao cliente destinatário.', 8.5, 1.0);
  pdf.paragraph('c) Autorização específica para a NF-e, o representante e o cliente aqui identificados, restrita à data e hora da retirada; produz efeitos após a confirmação do cliente (gov.br ou WhatsApp).', 8.5, 1.8);

  pdf.bar('CONFIRMAÇÃO DO CLIENTE (TITULAR DA NF-e)');
  pdf.space(0.8);
  pdf.paragraph('Opção 1 — Assinatura eletrônica gov.br', 9.2, 1.0, 'bold', COLOR_NAVY);

  pdf.govBox('Espaço reservado para a assinatura eletrônica gov.br do CLIENTE (titular da NF-e)');
  pdf.paragraph('Validade jurídica (Lei nº 14.063/2020) · autenticidade em validar.iti.gov.br · assinatura apenas na via digital.', 7.4, 1.5, 'normal', COLOR_GRAY);
  pdf.paragraph('Opção 2 — Confirmação direta por WhatsApp (sem gov.br)', 9.2, 1.0, 'bold', COLOR_NAVY);
  pdf.paragraph('A Distribuidora São Paulo contata o cliente pelo WhatsApp cadastrado, que confirma as informações deste termo.', 8.5, 1.5);

  pdf.grid([
    ['WHATSAPP / CONTATO DO CADASTRO', getValue('zap'), 1.4],
    ['DATA / HORA DA CONFIRMAÇÃO', formatDate(getValue('zapdh'))]
  ]);

  pdf.signatures([
    ['DISTRIBUIDORA SÃO PAULO — EXPEDIÇÃO / RETIRADA', 'Assinatura posterior na via impressa, se necessária'],
    ['REPRESENTANTE RETIRANTE', 'Assinatura por extenso · nome legível (sem rubrica)']
  ]);
  pdf.footer(
    'Distribuidora São Paulo · CNPJ 13.424.484/0001-48 · CD Alça Viária — Marituba/PA',
    'Autorização de retirada confirmada pelo cliente (gov.br ou WhatsApp).'
  );
  return pdf.doc;
}

/** Restaura os valores padrão do formulário */
function resetForm() {
  clearForm();
  $('prazo').disabled = false;
  $('emissao').value = getToday();
  $('dret').value = getToday();
  $('local').value = 'CD Alça Viária';
}

function attachEvents() {
  applyMask('doc', maskDoc, { keyboard: 'text' });
  applyMask('repcpf', maskCPF);
  applyMask('valor', maskMoney, { fromEnd: true });
  applyMask('zap', maskPhone, { keyboard: 'tel' });
  applyMask('placa', maskPlate, { keyboard: 'text' });
  upperOnBlur(['cliente', 'rep']);

  // Pagamento à vista: exibe o aviso de 7 dias e bloqueia o campo "Prazo"
  const modal = createModal($('modal-prazo'), { focusId: 'btn-fechar-modal', closeOnBackdrop: true });
  $('btn-fechar-modal').onclick = modal.close;
  $('forma_pgto').addEventListener('change', (e) => {
    const aVista = e.target.value === 'A VISTA';
    $('prazo').disabled = aVista;
    if (aVista) {
      $('prazo').value = '';
      modal.open();
    }
  });
}

/** Regras próprias: CPF do representante, valor, placa e WhatsApp */
function validateTermo(setBad) {
  const repcpf = getValue('repcpf');
  const valor = getValue('valor');
  const placa = getValue('placa');
  const zap = getValue('zap');

  if (repcpf && !validateCPF(repcpf)) setBad('repcpf', 'CPF inválido');
  if (valor && !/[1-9]/.test(valor)) setBad('valor', 'Informe um valor maior que zero');
  if (placa && !validatePlate(placa)) setBad('placa', 'Placa inválida');
  if (zap && !validatePhone(zap)) setBad('zap', 'Telefone inválido. Informe o DDD e o número');
}

document.addEventListener('DOMContentLoaded', () => {
  $('f').innerHTML = SCHEMA
    .map(([title, fields]) => renderFieldset(title, renderFieldGrid(fields, REQ)))
    .join('');
  attachEvents();
  setupClearButton(resetForm);

  $('go').onclick = () => {
    if (!validateForm(REQ, validateTermo)) {
      setStatus('Corrija os campos destacados.', 'err');
      return;
    }

    downloadPDF({
      build: buildTermo,
      filename: `Termo_Retirada_Pedido_${toFileName(getValue('pedido'))}.pdf`,
      success: 'PDF gerado com sucesso!'
    });
  };
});
