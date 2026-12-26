/* ==========================================================================
   AUTORIZAÇÃO PERMANENTE — campos, regras e conteúdo do PDF
   Depende de: assets/logo-base64.js, comum/formulario.js e comum/pdf.js
   ========================================================================== */

const SCHEMA = [
  ['1. Identificação', [
    ['emissao', 'Data de emissão', 'date']
  ]],
  ['2. Cliente — Titular (Outorgante)', [
    ['cliente', 'Cliente (razão social / nome)', 'text', 'full'],
    ['doc', 'CNPJ / CPF'],
    ['telefone', 'Telefone / Contato']
  ]],
  ['3. Validade (Máximo 6 meses)', [
    ['validade', 'Período de validade', 'select-fixo', '', [
      ['30', '30 dias'], ['60', '60 dias'], ['90', '90 dias'], 
      ['120', '120 dias'], ['150', '150 dias'], ['180', '180 dias']
    ]],
    ['inicio', 'Início da vigência', 'date'],
    ['fim', 'Válido até (Calculado)', 'readonly']
  ]],
  ['4. Portadores Autorizados (Ao menos 1 obrigatório · máx. 6)', 'mot'],
  ['5. Veículos Autorizados (Ao menos 1 obrigatório · máx. 4)', 'vei']
];

// Grupos repetíveis: só o 1º aparece de início; os demais são adicionados sob demanda.
// "required" lista os campos exigidos quando um grupo adicional tiver qualquer dado preenchido.
const REPEATERS = {
  mot: {
    max: 6,
    noun: 'Motorista',
    addLabel: 'Adicionar motorista',
    fields: (i) => [
      [`mot${i}_nome`, i === 1 ? "1º Motorista - Nome" : "Nome", 'text', 'full'],
      [`mot${i}_cpf`, 'CPF'], [`mot${i}_cnh`, 'CNH']
    ],
    required: (i) => [`mot${i}_nome`, `mot${i}_cpf`]
  },
  vei: {
    max: 4,
    noun: 'Veículo',
    addLabel: 'Adicionar veículo',
    fields: (i) => [
      [`vei${i}_placa`, i === 1 ? "1º Veículo - Placa" : "Placa"], [`vei${i}_modelo`, 'Modelo / Cor']
    ],
    required: (i) => [`vei${i}_placa`, `vei${i}_modelo`]
  }
};

// Quantidade de grupos visíveis de cada tipo
const repCount = { mot: 1, vei: 1 };

const REQ = [
  'emissao', 'cliente', 'doc', 'telefone', 'inicio',
  'mot1_nome', 'mot1_cpf', 'vei1_placa', 'vei1_modelo'
];

/* ---------- Grupos repetíveis (motoristas e veículos) ---------- */

const renderRepeater = (key) => {
  const cfg = REPEATERS[key];
  let html = '';
  for (let i = 1; i <= cfg.max; i++) {
    html += `
      <div class="rep-item" id="${key}_grp${i}"${i > 1 ? ' hidden' : ''}>
        ${i > 1 ? `
          <div class="rep-head">
            <span>${i}º ${cfg.noun}</span>
            <button type="button" class="rep-del" data-rep="${key}" data-idx="${i}">Remover</button>
          </div>` : ''}
        ${renderFieldGrid(cfg.fields(i), REQ)}
      </div>`;
  }
  return html + `<button type="button" class="sec rep-add" id="${key}_add" data-rep="${key}"></button>`;
};

const groupIds = (key, i) => REPEATERS[key].fields(i).map(([id]) => id);
const groupHasData = (key, i) => groupIds(key, i).some((id) => getValue(id));

function updateRepeater(key) {
  const cfg = REPEATERS[key];
  for (let i = 1; i <= cfg.max; i++) $(`${key}_grp${i}`).hidden = i > repCount[key];
  const btn = $(`${key}_add`);
  btn.hidden = repCount[key] >= cfg.max;
  btn.textContent = `+ ${cfg.addLabel} (${repCount[key]}/${cfg.max})`;
}

function addGroup(key) {
  if (repCount[key] >= REPEATERS[key].max) return;
  repCount[key]++;
  updateRepeater(key);
  $(groupIds(key, repCount[key])[0]).focus();
}

// Remove o grupo "idx" deslocando os grupos seguintes uma posição para cima
function removeGroup(key, idx) {
  const last = repCount[key];
  for (let i = idx; i < last; i++) {
    const dst = groupIds(key, i), src = groupIds(key, i + 1);
    dst.forEach((id, n) => { $(id).value = $(src[n]).value; clearFieldError(id); });
  }
  groupIds(key, last).forEach((id) => { $(id).value = ''; clearFieldError(id); });
  repCount[key]--;
  updateRepeater(key);
}

// Lista apenas os grupos realmente preenchidos (para o PDF)
const filledGroups = (key) => {
  const out = [];
  for (let i = 1; i <= repCount[key]; i++) if (groupHasData(key, i)) out.push(i);
  return out;
};

/** Calcula o fim da vigência a partir do início e do período escolhido */
function updateEndDate() {
  const start = getValue('inicio');
  if (!start) {
    $('fim').value = '';
    return;
  }
  const d = new Date(`${start}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + parseInt(getValue('validade'), 10));
  $('fim').value = formatDate(d.toISOString().slice(0, 10));
}

/** Monta o PDF a partir dos dados do formulário */
function buildAutorizacao(scale, logoBase64) {
  const pdf = createPDF(scale);

  pdf.header(
    logoBase64,
    'DOCUMENTO DE CADASTRO COMERCIAL',
    'Preenchimento digital · Validação por assinatura GOV.BR'
  );
  pdf.title('AUTORIZAÇÃO PERMANENTE DE PORTADORES', 'RETIRADA NO CD ALÇA VIÁRIA · ASSINATURA EXCLUSIVA GOV.BR');

  pdf.grid([['DATA DE EMISSÃO', formatDate(getValue('emissao'))]]);
  pdf.space(1.8);

  pdf.bar('1. DA DISTRIBUIDORA (EMITENTE / DEPOSITÁRIA)');
  pdf.space(0.8);
  pdf.paragraph('SÃO PAULO DISTRIBUIDORA DE MATERIAIS DE CONSTRUÇÃO LTDA (DISTRIBUIDORA SÃO PAULO — O ATACADO DA CONSTRUÇÃO), inscrita no CNPJ/MF sob o nº 13.424.484/0001-48, com Centro de Distribuição na Alça Viária, Marituba/PA (“CD Alça Viária”), responsável pela guarda e liberação da mercadoria.');

  pdf.bar('2. DO CLIENTE — TITULAR (OUTORGANTE)');
  pdf.grid([
    ['CLIENTE (RAZÃO SOCIAL / NOME)', getValue('cliente'), 2.6],
    ['CNPJ / CPF', getValue('doc'), 1.5],
    ['TELEFONE / CONTATO', getValue('telefone'), 1.5]
  ]);
  pdf.space(1.8);

  pdf.bar('3. DA VALIDADE (SELECIONADA PELO CLIENTE · MÁXIMO 6 MESES)');
  pdf.space(0.8);
  pdf.paragraph('O cliente seleciona o período de validade desta autorização, limitado ao máximo de 6 (seis) meses. Encerrado o prazo, a autorização perde a validade automaticamente.');
  pdf.grid([
    ['PERÍODO SELECIONADO', getValue('validade') + ' dias', 1],
    ['INÍCIO DA VIGÊNCIA', formatDate(getValue('inicio')), 1],
    ['VÁLIDO ATÉ', getValue('fim'), 1]
  ]);
  pdf.space(1.8);

  pdf.bar('4. DOS PORTADORES AUTORIZADOS (MOTORISTAS)');
  pdf.tableRow([['NOME DO MOTORISTA', 2.5], ['CPF', 1], ['CNH', 1]], true);
  filledGroups('mot').forEach((i) => {
    pdf.tableRow([[getValue(`mot${i}_nome`), 2.5], [getValue(`mot${i}_cpf`), 1], [getValue(`mot${i}_cnh`), 1]]);
  });
  pdf.space(1.8);

  pdf.bar('5. DOS VEÍCULOS AUTORIZADOS');
  pdf.tableRow([['PLACA', 1], ['MODELO / COR', 2.5]], true);
  filledGroups('vei').forEach((i) => {
    pdf.tableRow([[getValue(`vei${i}_placa`), 1], [getValue(`vei${i}_modelo`), 2.5]]);
  });
  pdf.space(0.8);
  pdf.paragraph('Qualquer motorista listado pode conduzir qualquer veículo listado — a autorização vincula-se às pessoas e placas indicadas, não a combinações fixas.', 7.8, 1.5, 'italic', COLOR_GRAY);
  pdf.space(1.8);

  pdf.bar('6. OBJETO, RESPONSABILIDADES E REVOGAÇÃO');
  pdf.space(0.8);
  pdf.paragraph('a) O cliente AUTORIZA os motoristas e veículos acima a retirar, no CD Alça Viária, as mercadorias referentes às suas notas fiscais, durante a vigência selecionada.', 8.5, 1.0);
  pdf.paragraph('b) A cada retirada, a Expedição confere a CNH do motorista contra esta lista e registra a NF; não havendo correspondência, a retirada não é liberada.', 8.5, 1.0);
  pdf.paragraph('c) Efetuada a retirada, a guarda e o transporte passam ao portador/cliente, que responde por avarias e extravio até o destino.', 8.5, 1.0);
  pdf.paragraph('d) Esta autorização pode ser revogada a qualquer momento pelo cliente (por escrito ou WhatsApp à Distribuidora São Paulo) e produz efeitos somente após a assinatura eletrônica gov.br do cliente.', 8.5, 1.0);
  pdf.paragraph('Fundamentos: NF-e/DANFE (Ajuste SINIEF nº 07/2005; RICMS/PA); mandato (arts. 653+ do Código Civil); assinatura eletrônica avançada gov.br (Lei nº 14.063/2020).', 7.8, 1.5, 'italic', COLOR_GRAY);

  pdf.bar('ASSINATURA ELETRÔNICA DO CLIENTE — GOV.BR (OBRIGATÓRIA)');
  pdf.govBox('Espaço reservado para a assinatura eletrônica gov.br do CLIENTE (titular)');

  pdf.paragraph('Válida somente com assinatura eletrônica gov.br do cliente titular · Lei nº 14.063/2020 · autenticidade em validar.iti.gov.br · consta apenas na via digital.', 7.4, 1.5, 'normal', COLOR_GRAY);

  pdf.signatures([
    ['DISTRIBUIDORA SÃO PAULO — EXPEDIÇÃO', 'Recebimento e arquivo da autorização (via impressa)'],
    ['RESPONSÁVEL PELO CLIENTE (VIA IMPRESSA)', 'Assinatura por extenso · nome legível (sem rubrica)']
  ]);
  pdf.footer(
    'Distribuidora São Paulo · CNPJ 13.424.484/0001-48 · CD Alça Viária — Marituba/PA',
    'Autorização Permanente confirmada pelo cliente (gov.br).'
  );
  return pdf.doc;
}

/** Restaura os valores padrão do formulário */
function resetForm() {
  clearForm();
  Object.keys(REPEATERS).forEach((key) => {
    repCount[key] = 1;
    updateRepeater(key);
  });
  $('emissao').value = getToday();
  $('inicio').value = getToday();
  updateEndDate();
}

function attachEvents() {
  applyMask('doc', maskDoc, { keyboard: 'text' });
  applyMask('telefone', maskPhone, { keyboard: 'tel' });
  upperOnBlur(['cliente']);

  for (let i = 1; i <= REPEATERS.mot.max; i++) {
    applyMask(`mot${i}_cpf`, maskCPF);
    upperOnBlur([`mot${i}_nome`]);
  }
  for (let i = 1; i <= REPEATERS.vei.max; i++) {
    applyMask(`vei${i}_placa`, maskPlate, { keyboard: 'text' });
    upperOnBlur([`vei${i}_modelo`]);
  }

  // Botões de adicionar / remover motoristas e veículos
  $('f').addEventListener('click', (e) => {
    const add = e.target.closest('.rep-add');
    const del = e.target.closest('.rep-del');
    if (add) addGroup(add.dataset.rep);
    if (del) removeGroup(del.dataset.rep, parseInt(del.dataset.idx, 10));
  });

  $('inicio').addEventListener('input', updateEndDate);
  $('validade').addEventListener('change', updateEndDate);
}

/** Regras próprias: telefone, grupos adicionais incompletos, CPF dos motoristas e placas */
function validateGroups(setBad) {
  const telefone = getValue('telefone');
  if (telefone && !validatePhone(telefone)) setBad('telefone', 'Telefone inválido. Informe o DDD e o número');

  Object.entries(REPEATERS).forEach(([key, cfg]) => {
    for (let i = 2; i <= repCount[key]; i++) {
      if (!groupHasData(key, i)) continue;
      cfg.required(i).forEach((id) => {
        if (!getValue(id)) setBad(id, 'Campo obrigatório');
      });
    }
  });

  for (let i = 1; i <= repCount.mot; i++) {
    const cpf = getValue(`mot${i}_cpf`);
    if (cpf && !validateCPF(cpf)) setBad(`mot${i}_cpf`, 'CPF inválido');
  }
  for (let i = 1; i <= repCount.vei; i++) {
    const placa = getValue(`vei${i}_placa`);
    if (placa && !validatePlate(placa)) setBad(`vei${i}_placa`, 'Placa inválida');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  $('f').innerHTML = SCHEMA
    .map(([title, content]) => renderFieldset(
      title,
      typeof content === 'string' ? renderRepeater(content) : renderFieldGrid(content, REQ)
    ))
    .join('');
  attachEvents();
  setupClearButton(resetForm);

  $('go').onclick = () => {
    if (!validateForm(REQ, validateGroups)) {
      setStatus('Corrija os campos destacados.', 'err');
      return;
    }

    const cliente = toFileName(getValue('cliente')) || 'Avulso';
    downloadPDF({
      build: buildAutorizacao,
      filename: `Autorizacao_Permanente_${cliente}.pdf`,
      success: 'PDF gerado. Agora é só enviar ao cliente para assinatura no gov.br.'
    });
  };
});
