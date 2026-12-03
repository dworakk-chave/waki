/* ============================================================
   Waki Barbearia — main.js (Versão Final Definitiva)
   ============================================================ */

const SUPABASE_URL = 'https://linsejwevazyvwxbloiz.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Ag6z-vgDxd9FE5wEdlXsrQ_ByL8sxbY';
const WHATSAPP_NUMERO = '5542988919135'; // (42) 98891-9135

// Horários fixos de 1 em 1 hora
const HORARIOS = ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00'];

let supabaseClient = null;
if (typeof supabase !== 'undefined') {
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

const anoEl = document.getElementById('ano'); 
if (anoEl) anoEl.textContent = new Date().getFullYear();

/* --- BANNER DE COOKIES --- */
(function cookies() {
  const banner = document.getElementById('cookie-banner'); 
  if (!banner) return;
  if (localStorage.getItem('waki_cookies')) { banner.remove(); return; }
  document.getElementById('cookie-accept')?.addEventListener('click', () => { localStorage.setItem('waki_cookies', 'aceito'); banner.remove(); });
  document.getElementById('cookie-decline')?.addEventListener('click', () => { localStorage.setItem('waki_cookies', 'recusado'); banner.remove(); });
})();

/* --- LÓGICA DO FORMULÁRIO --- */
const form = document.getElementById('form-agendamento');
const sucesso = document.getElementById('sucesso');

if (form) {
  const campos = ['nome', 'telefone', 'servico', 'data', 'hora', 'aceite'];
  
  const showError = (name, msg) => { 
    const el = document.querySelector(`[data-error-for="${name}"]`); 
    if (el) el.textContent = msg; 
    const input = document.getElementById(name); 
    if (input) input.classList.toggle('invalid', !!msg); 
  };
  
  const limparErros = () => campos.forEach(c => showError(c, ''));

  const validar = () => {
    limparErros(); 
    let ok = true;
    
    if (document.getElementById('nome').value.trim().length < 3) { showError('nome', 'Informe seu nome completo.'); ok = false; }
    
    const tel = document.getElementById('telefone').value.replace(/\D/g, ''); 
    if (tel.length < 10 || tel.length > 11) { showError('telefone', 'Telefone inválido.'); ok = false; }
    
    if (!document.getElementById('servico').value) { showError('servico', 'Escolha um serviço.'); ok = false; }
    
    const dataVal = document.getElementById('data').value; 
    if (!dataVal) { 
      showError('data', 'Escolha uma data.'); ok = false; 
    } else { 
      const hoje = new Date(); hoje.setHours(0,0,0,0); 
      const d = new Date(dataVal + 'T00:00:00'); 
      if (d < hoje) { showError('data', 'A data não pode ser no passado.'); ok = false; } 
    }
    
    if (!document.getElementById('hora').value) { showError('hora', 'Escolha um horário.'); ok = false; }
    
    if (!document.getElementById('aceite').checked) { showError('aceite', 'Você precisa aceitar os termos.'); ok = false; }
    
    return ok;
  };

  const dataInput = document.getElementById('data');
  const horaSelect = document.getElementById('hora');
  
  // Impede datas passadas
  const hoje = new Date(); hoje.setHours(0,0,0,0); 
  dataInput.min = hoje.toISOString().split('T')[0];

  /* --- PREENCHE OS HORÁRIOS NA TELA --- */
  const preencherHorarios = (ocupados = []) => {
    horaSelect.innerHTML = '<option value="">Selecione o horário…</option>';
    
    HORARIOS.forEach(h => {
      const opt = document.createElement('option');
      opt.value = h; 
      
      // Se o horário estiver na lista de ocupados, bloqueia e pinta de vermelho
      if (ocupados.includes(h)) {
        opt.disabled = true; 
        opt.textContent = `${h} (Ocupado)`; 
        opt.style.color = '#ff4d4d';
      } else {
        opt.textContent = h;
      }
      horaSelect.appendChild(opt);
    });
    
    horaSelect.disabled = false;
  };

  /* --- BUSCA OS OCUPADOS NO BANCO --- */
  const carregarHorarios = async () => {
    const data = dataInput.value;
    
    if (!data || !supabaseClient) { 
      horaSelect.innerHTML = '<option value="">Selecione uma data primeiro</option>';
      horaSelect.disabled = true;
      return; 
    }
    
    horaSelect.innerHTML = '<option value="">Buscando horários...</option>';
    horaSelect.disabled = true;

    try {
      // Busca direto na tabela agendamentos
      const { data: rows, error } = await supabaseClient
        .from('agendamentos')
        .select('hora')
        .eq('data', data);
        
      if (error) throw error;
      
      // Converte "08:00:00" para "08:00" e filtra
      const ocupados = (rows || []).map(r => String(r.hora).substring(0, 5));
      
      preencherHorarios(ocupados);
    } catch (error) { 
      console.error("Erro ao buscar ocupados:", error);
      preencherHorarios([]); // Se der erro, libera todos (mas o banco ainda bloqueia no final)
    }
  };

  // Toda vez que mudar a data, busca os horários de novo
  dataInput.addEventListener('change', carregarHorarios);

  /* --- MÁSCARA DE TELEFONE --- */
  const telInput = document.getElementById('telefone');
  telInput.addEventListener('input', () => {
    let v = telInput.value.replace(/\D/g,'').slice(0,11);
    if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
    else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
    telInput.value = v;
  });

  /* --- ENVIO DO AGENDAMENTO --- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!validar()) { return; }
    if (!supabaseClient) { alert('Sistema indisponível.'); return; }

    const btnSubmit = form.querySelector('button[type="submit"]');
    btnSubmit.disabled = true; 
    btnSubmit.textContent = 'Enviando...';

    const dados = {
      nome: document.getElementById('nome').value.trim(),
      telefone: document.getElementById('telefone').value,
      servico: document.getElementById('servico').value,
      data: dataInput.value, 
      hora: horaSelect.value
    };

    // Insere no banco
    const { error } = await supabaseClient.from('agendamentos').insert([dados]);
    
    if (error) {
      console.error("Erro Supabase:", error);
      
      // Código 23505 significa que outra pessoa agendou esse horário no mesmo segundo
      if (error.code === '23505') { 
        alert('Ops! Esse horário acabou de ser ocupado por outra pessoa. Por favor, escolha outro.'); 
        carregarHorarios(); 
      } else { 
        alert('Erro ao enviar. Verifique sua conexão e tente novamente.'); 
      }
      
      btnSubmit.disabled = false; 
      btnSubmit.textContent = 'Confirmar agendamento'; 
      return;
    }

    // ===== SUCESSO =====
    await carregarHorarios(); // Recarrega a lista para marcar o que acabou de ser agendado
    form.hidden = true; 
    sucesso.hidden = false; 
    sucesso.scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    btnSubmit.disabled = false; 
    btnSubmit.textContent = 'Confirmar agendamento';

    // WhatsApp
    const mensagem = `Olá! Acabei de agendar pelo site da Waki Barbearia.\n\n*Nome:* ${dados.nome}\n*Telefone:* ${dados.telefone}\n*Serviço:* ${dados.servico}\n*Data:* ${dados.data.split('-').reverse().join('/')}\n*Horário:* ${dados.hora}\n\nPode confirmar, por favor?`;
    const urlWhatsApp = `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensagem)}`;
    
    setTimeout(() => { window.open(urlWhatsApp, '_blank'); }, 1000);
  });

  /* --- NOVO AGENDAMENTO --- */
  document.getElementById('novo-agendamento')?.addEventListener('click', () => {
    form.reset(); 
    limparErros(); 
    horaSelect.innerHTML = '<option value="">Selecione uma data primeiro</option>';
    horaSelect.disabled = true;
    sucesso.hidden = true; 
    form.hidden = false; 
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}