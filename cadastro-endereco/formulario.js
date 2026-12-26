/* ==========================================================================
   CADASTRO DE ENDEREÇO — campos, regras e conteúdo do PDF
   Depende de: assets/logo-base64.js, comum/formulario.js e comum/pdf.js
   ========================================================================== */

const SCHEMA = [
  ['Identificação do Cliente', [
    ['cod_cliente', 'Código do cliente'],
    ['razao_social', 'Razão Social / Nome', 'text', 'full'],
    ['doc', 'CNPJ / CPF']
  ]],
  ['1. Dados do Local de Entrega', [
    ['cep', 'CEP'],
    ['endereco', 'Endereço (Rua/Avenida)', 'text', 'full'],
    ['numero', 'Número'],
    ['complemento', 'Complemento (Sala, Apto, Casa)'],
    ['ponto_referencia', 'Ponto de referência', 'text', 'full'],
    ['bairro', 'Bairro'],
    ['cidade', 'Cidade'],
    ['uf', 'Estado (UF)', 'select', '', ['MA','PA']]
  ]],
  ['Informações do Recebedor', [
    ['recebedor', 'Recebedor / Pessoa responsável', 'text'],
    ['telefone', 'Número de telefone', 'tel']
  ]],
  ['Assinatura Digital', [
    ['resp_assinatura', 'Responsável pela assinatura digital', 'select', 'full', ['RCA', 'CLIENTE']]
  ]]
];

const REQ = [
  'cod_cliente', 'razao_social', 'doc', 
  'cep', 'endereco', 'numero', 'bairro', 'cidade', 'uf',
  'recebedor', 'telefone', 'resp_assinatura'
];

/* ---------- Busca de CEP (ViaCEP) ---------- */

const UFS_ATENDIDAS = ['MA', 'PA'];
let cepStatus = null;   // { digits, ok }
let cepRequestId = 0;
let cepAutoFill = {};   // Últimos valores preenchidos pela busca, por campo
const CEP_TIMEOUT = 8000; // Tempo máximo de espera pela resposta, em ms

/**
 * Preenche um campo com o dado do CEP. Se o CEP não traz o dado (ex: CEP único da cidade),
 * preserva o que o usuário digitou e apaga somente o que veio de uma busca anterior.
 * Também preserva o campo alterado enquanto a busca estava em andamento.
 */
function fillFromCEP(id, value, valueBefore) {
  if ($(id).value !== valueBefore) return;
  const text = (value || '').toUpperCase();
  if (text) {
    $(id).value = text;
    clearFieldError(id);
  } else if ($(id).value === cepAutoFill[id]) $(id).value = '';
  cepAutoFill[id] = text;
}

async function onCEPChange() {
  const digits = onlyDigits(getValue('cep'));
  const msg = $('m_cep');
  const reqId = ++cepRequestId;

  cepStatus = null;
  clearFieldError('cep');
  clearFieldError('uf');
  if (digits.length < 8) return;

  msg.style.color = 'var(--mut)';
  msg.textContent = 'Buscando CEP...';

  const before = {};
  ['endereco', 'bairro', 'cidade'].forEach((id) => (before[id] = $(id).value));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CEP_TIMEOUT);

  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal: controller.signal });
    if (!res.ok) throw new Error(`ViaCEP respondeu ${res.status}`);
    const data = await res.json();
    if (reqId !== cepRequestId) return; // resposta antiga, o usuário já mudou o CEP

    if (data.erro) {
      cepStatus = { digits, ok: false };
      setFieldError('cep', 'CEP não encontrado');
      return;
    }

    cepStatus = { digits, ok: true };
    clearFieldError('cep');

    fillFromCEP('endereco', data.logradouro, before.endereco);
    fillFromCEP('bairro', data.bairro, before.bairro);
    fillFromCEP('cidade', data.localidade, before.cidade);

    const uf = (data.uf || '').toUpperCase();
    const atendida = UFS_ATENDIDAS.includes(uf);
    $('uf').value = atendida ? uf : '';
    $('m_uf').textContent = atendida ? '' : `Este CEP é de ${uf}. Atendemos somente MA e PA.`;

    // Avança para o número somente se o usuário ainda estiver no CEP
    if (document.activeElement === $('cep')) $('numero').focus();
  } catch (e) {
    if (reqId !== cepRequestId) return;
    // Sem conexão ou serviço fora do ar: permite preenchimento manual
    cepStatus = { digits, ok: true };
    msg.style.color = 'var(--mut)';
    msg.textContent = 'Não foi possível consultar o CEP. Preencha o endereço manualmente.';
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Janela de responsabilidade do RCA ---------- */

function buildRCAModal() {
  const div = document.createElement('div');
  div.id = 'rca_modal';
  div.className = 'modal-overlay hidden';
  div.innerHTML = `
    <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="rca_title">
      <h3 id="rca_title">Responsabilidade do RCA</h3>
      <p>Ao assinar como RCA, confirmo que o cliente solicitou este endereço de entrega e que conferi os dados informados. Em caso de erro, omissão ou uso indevido do endereço, estou ciente de que poderá ser cobrada a taxa prevista neste documento.</p>
      <div style="text-align:left">
        <div style="margin-bottom:10px">
          <label for="rca_codigo">Código do RCA *</label>
          <input id="rca_codigo" type="text" autocomplete="off">
          <div class="msg" id="m_rca_codigo"></div>
        </div>
        <div style="margin-bottom:10px">
          <label for="rca_nome">Nome do RCA *</label>
          <input id="rca_nome" type="text" autocomplete="off">
          <div class="msg" id="m_rca_nome"></div>
        </div>
        <div style="margin-bottom:10px">
          <label for="rca_cpf">CPF do RCA *</label>
          <input id="rca_cpf" type="text" inputmode="numeric" autocomplete="off">
          <div class="msg" id="m_rca_cpf"></div>
        </div>
        <label style="text-transform:none;font-size:0.85rem;font-weight:400;display:flex;gap:8px;align-items:flex-start;color:var(--ink);">
          <input id="rca_check" type="checkbox" style="width:auto;margin-top:3px;">
          <span>Declaro que conferi os dados com o cliente e assumo a responsabilidade pelas informações registradas.</span>
        </label>
        <div class="msg" id="m_rca_check"></div>
      </div>
      <div class="bar" style="margin-top:16px;">
        <button class="sec" id="rca_cancel" type="button">Cancelar</button>
        <button class="pri" id="rca_ok" type="button">Confirmar e gerar PDF</button>
      </div>
    </div>`;
  document.body.appendChild(div);
}

function validateRCAModal() {
  let ok = true;
  document.querySelectorAll('#rca_modal .msg').forEach((m) => (m.textContent = ''));

  ['rca_codigo', 'rca_nome'].forEach((id) => {
    if (!$(id).value.trim()) {
      $(`m_${id}`).textContent = 'Campo obrigatório';
      ok = false;
    }
  });

  const cpf = onlyDigits($('rca_cpf').value);
  if (!cpf) {
    $('m_rca_cpf').textContent = 'Campo obrigatório';
    ok = false;
  } else if (!validateCPF(cpf)) {
    $('m_rca_cpf').textContent = 'CPF inválido';
    ok = false;
  }

  if (!$('rca_check').checked) {
    $('m_rca_check').textContent = 'Confirme a responsabilidade para continuar';
    ok = false;
  }
  return ok;
}

/** Prepara a janela do RCA e retorna a função que a abre */
function setupRCAModal(onConfirm) {
  buildRCAModal();
  applyMask('rca_cpf', maskCPF);
  const modal = createModal($('rca_modal'), { focusId: 'rca_codigo' });
  $('rca_modal').addEventListener('input', (e) => ($(`m_${e.target.id}`).textContent = ''));

  $('rca_cancel').onclick = modal.close;
  $('rca_ok').onclick = () => {
    if (!validateRCAModal()) return;
    const signer = {
      type: 'RCA',
      code: getValue('rca_codigo'),
      name: getValue('rca_nome').toUpperCase(),
      doc: getValue('rca_cpf')
    };
    modal.close();
    onConfirm(signer);
  };

  return () => {
    ['rca_codigo', 'rca_nome', 'rca_cpf'].forEach((id) => ($(id).value = ''));
    $('rca_check').checked = false;
    document.querySelectorAll('#rca_modal .msg').forEach((m) => (m.textContent = ''));
    modal.open();
  };
}

/**
 * Monta o PDF a partir dos dados do formulário.
 * @param {{ type: string, code?: string, name?: string, doc?: string }} signer - Quem assina (RCA ou CLIENTE).
 */
function buildCadastro(scale, logoBase64, signer) {
  const pdf = createPDF(scale);

  pdf.header(
    logoBase64,
    'DOCUMENTO DE CONTROLE COMERCIAL / LOGÍSTICO',
    'Preenchimento digital · Confirmação por gov.br'
  );
  pdf.title('CADASTRO DE NOVO LOCAL DE ENTREGA');

  pdf.grid([
    ['CÓDIGO DO CLIENTE', getValue('cod_cliente'), 1],
    ['RAZÃO SOCIAL / NOME', getValue('razao_social'), 3],
    ['CNPJ / CPF', getValue('doc'), 1.5]
  ]);
  pdf.space(1.8);

  pdf.bar('1. DADOS DO LOCAL DE ENTREGA');
  pdf.space(0.8);
  pdf.paragraph('Endereço exato onde a mercadoria será entregue.');
  
  pdf.grid([
    ['CEP', getValue('cep'), 1],
    ['ENDEREÇO (RUA/AVENIDA)', getValue('endereco'), 2.5],
    ['NÚMERO', getValue('numero'), 0.8],
    ['COMPLEMENTO', getValue('complemento'), 1.2]
  ]);
  pdf.grid([
    ['BAIRRO', getValue('bairro'), 1.5],
    ['CIDADE', getValue('cidade'), 1.5],
    ['ESTADO (UF)', getValue('uf'), 0.8]
  ]);
  pdf.grid([
    ['PONTO DE REFERÊNCIA', getValue('ponto_referencia'), 1]
  ]);
  pdf.space(1.8);

  pdf.bar('INFORMAÇÕES DO RECEBEDOR');
  pdf.space(0.8);
  pdf.grid([
    ['RECEBEDOR / PESSOA RESPONSÁVEL', getValue('recebedor'), 2],
    ['TELEFONE', getValue('telefone'), 1]
  ]);
  pdf.space(1.8);

  const nomeCliente = getValue('razao_social') || '_________________________';
  const docCliente = getValue('doc') || '_________________________';
  const isRCA = !!(signer && signer.type === 'RCA');

  // O texto muda conforme quem assina: o cliente declara sobre o próprio cadastro,
  // e o RCA, sobre as informações que registrou em atendimento ao cliente.
  const abertura = isRCA
    ? `Eu, ${signer.name}, CPF nº ${signer.doc}, código RCA ${signer.code}, responsável pelo atendimento do cliente ${nomeCliente}, CNPJ/CPF nº ${docCliente}, declaro perante a São Paulo Distribuidora de Materiais de Construção LTDA que:`
    : `Eu, ${nomeCliente}, inscrito(a) sob o CPF/CNPJ nº ${docCliente}, declaro, para todos os fins de direito e perante a São Paulo Distribuidora de Materiais de Construção LTDA, que:`;

  const declaracoes = isRCA
    ? [
      '1. O endereço de entrega informado no item 1 foi solicitado pelo cliente e é diferente do endereço constante no cadastro fiscal do cliente (Receita Federal/Sintegra).',
      '2. Conferi com o cliente os dados do local de entrega e do recebedor e respondo pela exatidão das informações que registrei neste documento.',
      '3. O cliente está ciente de que a Nota Fiscal Eletrônica (NF-e) será emitida com o local de entrega informado no item 1 (Grupo G – Identificação do Local de Entrega).',
      '4. Comprometo-me a comunicar imediatamente à Distribuidora qualquer alteração ou erro nos dados informados.',
      '5. Estou ciente de que, se a entrega não for concluída por erro ou omissão nos dados que informei, ou se o endereço for usado de forma indevida, poderá ser cobrada de mim a taxa correspondente, após a apuração do ocorrido e com oportunidade de me manifestar.'
    ]
    : [
      '1. Estou ciente de que o endereço de entrega fornecido no item 1 é diferente do meu endereço constante no cadastro fiscal oficial (Receita Federal/Sintegra).',
      '2. Assumo total responsabilidade pela veracidade, validade e exatidão do endereço de entrega divergente fornecido acima.',
      '3. Autorizo, expressamente, a São Paulo Distribuidora de Materiais de Construção LTDA a emitir a Nota Fiscal Eletrônica (NF-e) com as informações do Grupo G (Identificação do Local de Entrega) conforme os dados fornecidos no item 1.',
      '4. Comprometo-me a arcar com quaisquer custos adicionais (frete, armazenagem, taxas, etc.) decorrentes de insucesso na entrega causado por inexatidão, insuficiência ou alteração dos dados do local de entrega fornecidos neste documento.',
      '5. Isento a São Paulo Distribuidora de Materiais de Construção LTDA de qualquer responsabilidade fiscal, tributária ou logística decorrente desta divergência de endereço.'
    ];

  pdf.bar(isRCA ? '2. DECLARAÇÃO DE RESPONSABILIDADE E CIÊNCIA DO RCA' : '2. DECLARAÇÃO DE RESPONSABILIDADE E CIÊNCIA');
  pdf.space(0.8);
  pdf.paragraph(abertura);
  pdf.space(2);
  declaracoes.forEach((texto, i) => {
    pdf.paragraph(texto, 8.5, i === declaracoes.length - 1 ? 2.0 : 1.2);
  });

  // --- BLOCO DE ASSINATURA GOV.BR ---
  pdf.bar(isRCA ? 'ASSINATURA DO RCA' : 'ASSINATURA DO CLIENTE');
  pdf.space(0.8);

  const dataAtual = new Date();
  const optionsDate = { day: '2-digit', month: 'long', year: 'numeric' };
  const dataFormatada = dataAtual.toLocaleDateString('pt-BR', optionsDate);
  pdf.paragraph(`Emitido em: ${dataFormatada}`, 8.5, 2.0, 'italic', COLOR_GRAY);

  const assNome = isRCA ? `${signer.name} · Código RCA ${signer.code}` : nomeCliente;
  const assDoc = isRCA ? signer.doc : docCliente;
  const assLabel = isRCA
    ? 'Espaço reservado para a assinatura eletrônica gov.br do RCA'
    : 'Espaço reservado para a assinatura eletrônica gov.br do CLIENTE';
  pdf.govBox(assLabel, [assNome, assDoc]);
  pdf.paragraph('Validade jurídica (Lei nº 14.063/2020) · autenticidade em validar.iti.gov.br · assinatura apenas na via digital.', 7.4, 1.5, 'normal', COLOR_GRAY);

  pdf.footer(
    'Distribuidora São Paulo · CNPJ 13.424.484/0001-48 · Setor Logístico / Comercial',
    'Documento válido após assinatura gov.br.'
  );
  return pdf.doc;
}

const generateCadastro = (signer) => downloadPDF({
  build: (scale, logoBase64) => buildCadastro(scale, logoBase64, signer),
  filename: `Cadastro_Entrega_${toFileName(getValue('cod_cliente'))}.pdf`,
  success: 'PDF gerado com sucesso!'
});

/** Limpa o formulário e descarta buscas de CEP em andamento */
function resetForm() {
  cepStatus = null;
  cepRequestId++;
  cepAutoFill = {};
  clearForm();
}

function attachEvents() {
  applyMask('doc', maskDoc, { keyboard: 'text' });
  applyMask('cep', maskCEP);
  applyMask('telefone', maskPhone, { keyboard: 'tel' });
  $('cep').addEventListener('input', onCEPChange);
  upperOnBlur(['razao_social', 'endereco', 'bairro', 'cidade', 'complemento', 'ponto_referencia', 'recebedor']);
}

/** Regras próprias: telefone do recebedor e CEP */
function validateCadastro(setBad) {
  const telefone = getValue('telefone');
  if (telefone && !validatePhone(telefone)) setBad('telefone', 'Telefone inválido. Informe o DDD e o número');

  const digits = onlyDigits(getValue('cep'));
  if (digits && digits.length !== 8) {
    setBad('cep', 'CEP incompleto');
  } else if (cepStatus && cepStatus.digits === digits && !cepStatus.ok) {
    setBad('cep', 'CEP não encontrado');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  $('f').innerHTML = SCHEMA
    .map(([title, fields]) => renderFieldset(title, renderFieldGrid(fields, REQ)))
    .join('');
  attachEvents();

  const openRCAModal = setupRCAModal(generateCadastro);

  setupClearButton(resetForm);
  $('go').onclick = () => {
    if (!validateForm(REQ, validateCadastro)) {
      setStatus('Corrija os campos destacados.', 'err');
      return;
    }
    setStatus('');

    if (getValue('resp_assinatura') === 'RCA') openRCAModal();
    else generateCadastro({ type: 'CLIENTE' });
  };
});
