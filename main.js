/* ============================================================
   Waki Barbearia — main.js
   Horários fixos de 1h, bloqueio de ocupados e WhatsApp
   ============================================================ */

/* ---------- CONFIGURAÇÃO ---------- */
const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
const SUPABASE_KEY = 'SUA_PUBLISHABLE_KEY_AQUI';

// ⚠️ Troque pelo número do barbeiro: código do país + DDD + número (só dígitos)
const WHATSAPP_NUMERO = '5511912345678';

// Horários fixos (08:00 até 19:00, de 1 em 1 hora)
const HORARIOS = [
  '08:00','09:00','10:00','11:00','12:00','13:00',
  '14:00','15:00','16:00','17:00','18:00','19:00'
];

let supabaseClient = null;
if (typeof supabase !== 'undefined') {
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} else {
  console.error('SDK do Supabase não carregou.');
}

/* ---------- ANO NO FOOTER ---------- */
const anoEl = document.getElementById('ano');
if (anoEl) anoEl.textContent = new Date().getFullYear();

/* ---------- BANNER DE COOKIES ---------- */
(function cookies() {
  const banner = document.getElementById('cookie-banner');
  if (!banner) return;
  if (localStorage.getItem('waki_cookies')) { banner.remove(); return; }
  document.getElementById('cookie-accept')?.addEventListener('click', () => {
    localStorage.setItem('waki_cookies', 'aceito'); banner.remove();
  });
  document.getElementById('cookie-decline')?.addEventListener('click', () => {
    localStorage.setItem('waki_cookies', 'recusado'); banner.remove();
  });
})();

/* ---------- FORMULÁRIO ---------- */
const form = document.getElementById('form-agendamento');
const sucesso = document.getElementById('sucesso');

if (form) {
  const campos = ['nome','telefone','servico','data','hora','aceite'];

  const showError = (name, msg) => {
    const el = document.querySelector(`[data-error-for="${name}"]`);
    if (el) el.textContent = msg;
    const input = document.getElementById(name);
    if (input) input.classList.toggle('invalid', !!msg);
  };
  const limparErros = () => campos.forEach(c => showError(c, ''));

  /* --- Preenche o select de horários --- */
  const horaSelect = document.getElementById('hora');
  const dataInput  = document.getElementById('data');
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  dataInput.min = hoje.toISOString().split('T')[0];

  const preencherHorarios = (ocupados = []) => {
    horaSelect.innerHTML = '<option value="">Selecione…</option>';
    HORARIOS.forEach(h => {
      const opt = document.createElement('option');
      opt.value = h;
      if (ocupados.includes(h)) {
        opt.disabled = true;
        opt.textContent = `${h} — ocupado`;
      } else {
        opt.textContent = h;
      }
      horaSelect.appendChild(opt);
    });
    horaSelect.disabled = false;
  };

  /* --- Busca horários ocupados no Supabase ao escolher a data --- */
  const carregarHorarios = async () => {
    const data = dataInput.value;
    horaSelect.innerHTML = '<option value="">Carregando…</option>';
    horaSelect.disabled = true;

    if (!data || !supabaseClient) {
      preencherHorarios([]);
      return;
    }

    const { data: rows, error } = await supabaseClient
      .from('horarios_ocupados')
      .select('hora')
      .eq('data', data);

    if (error) {
      console.warn('Não foi possível checar ocupados:', error);
      preencherHorarios([]);
      return;
    }

    // Normaliza "HH:MM:SS" -> "HH:MM"
    const ocupados = (rows || []).map(r => (r.hora || '').slice(0,5));
    preencherHorarios(ocupados);
  };

  dataInput.addEventListener('change', carregarHorarios);

  /* --- Máscara de telefone --- */
  const telInput = document.getElementById('telefone');
  telInput.addEventListener('input', () => {
    let v = telInput.value.replace(/\D/g,'').slice(0,11);
    if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
    else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
    telInput.value = v;
  });

  /* --- Validação --- */
  const validar = () => {
    limparErros();
    let ok = true;

    if (document.getElementById('nome').value.trim().length < 3) {
      showError('nome', 'Informe seu nome completo.'); ok = false;
    }

    const tel = document.getElementById('telefone').value.replace(/\D/g,'');
    if (tel.length < 10 || tel.length > 11) {
      showError('telefone', 'Telefone inválido.'); ok = false;
    }

    if (!document.getElementById('servico').value) {
      showError('servico', 'Escolha um serviço.'); ok = false;
    }

    if (!dataInput.value) {
      showError('data', 'Escolha uma data.'); ok = false;
    } else {
      const d = new Date(dataInput.value + 'T00:00:00');
      if (d < hoje) { showError('data', 'A data não pode ser no passado.'); ok = false; }
    }

    if (!horaSelect.value) {
      showError('hora', 'Escolha um horário.'); ok = false;
    }

    if (!document.getElementById('aceite').checked) {
      showError('aceite', 'Você precisa aceitar os termos.'); ok = false;
    }

    return ok;
  };

  /* --- Envio --- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validar()) {
      form.querySelector('.invalid')?.focus();
      return;
    }

    if (!supabaseClient) {
      alert('Sistema indisponível. Tente novamente mais tarde.');
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Enviando...';

    const dados = {
      nome: document.getElementById('nome').value.trim(),
      telefone: document.getElementById('telefone').value,
      servico: document.getElementById('servico').value,
      data: dataInput.value,
      hora: horaSelect.value
    };

    const { error } = await supabaseClient.from('agendamentos').insert([dados]);

    if (error) {
      console.error('Erro ao agendar:', error);
      // Se for conflito de horário (constraint unique), avisa
      if (error.code === '23505') {
        alert('Ops! Esse horário acabou de ser ocupado. Escolha outro.');
        carregarHorarios();
      } else {
        alert('Erro ao enviar. Tente novamente ou chame no WhatsApp.');
      }
      btn.disabled = false;
      btn.textContent = 'Confirmar agendamento';
      return;
    }

    /* --- Sucesso: esconde form, marca ocupado e abre WhatsApp --- */
    // Recarrega ocupados para refletir o novo agendamento
    await carregarHorarios();

    form.hidden = true;
    sucesso.hidden = false;
    sucesso.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Monta mensagem para o WhatsApp
    const msg =
      `Olá! Acabei de agendar pelo site da Waki Barbearia.%0A%0A` +
      `*Nome:* ${encodeURIComponent(dados.nome)}%0A` +
      `*Telefone:* ${encodeURIComponent(dados.telefone)}%0A` +
      `*Serviço:* ${encodeURIComponent(dados.servico)}%0A` +
      `*Data:* ${encodeURIComponent(dados.data)}%0A` +
      `*Horário:* ${encodeURIComponent(dados.hora)}%0A%0A` +
      `Pode confirmar, por favor?`;

    const url = `https://wa.me/${WHATSAPP_NUMERO}?text=${msg}`;

    // Abre em nova aba após um pequeno delay (dá tempo de ver a mensagem de sucesso)
    setTimeout(() => window.open(url, '_blank'), 800);

    btn.disabled = false;
    btn.textContent = 'Confirmar agendamento';
  });

  /* --- Novo agendamento --- */
  document.getElementById('novo-agendamento')?.addEventListener('click', () => {
    form.reset();
    limparErros();
    horaSelect.innerHTML = '<option value="">Selecione a data primeiro</option>';
    horaSelect.disabled = true;
    sucesso.hidden = true;
    form.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}