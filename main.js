/* ============================================================
   Waki Barbearia — main.js
   ============================================================ */

const SUPABASE_URL = 'https://linsejwevazyvwxbloiz.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Ag6z-vgDxd9FE5wEdlXsrQ_ByL8sxbY';
const WHATSAPP_NUMERO = '5542988919135'; 

const HORARIOS = ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00'];
let supabaseClient = null;
if (typeof supabase !== 'undefined') supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const anoEl = document.getElementById('ano'); if (anoEl) anoEl.textContent = new Date().getFullYear();

// Cookies
(function cookies() {
  const banner = document.getElementById('cookie-banner'); if (!banner) return;
  if (localStorage.getItem('waki_cookies')) { banner.remove(); return; }
  document.getElementById('cookie-accept')?.addEventListener('click', () => { localStorage.setItem('waki_cookies', 'aceito'); banner.remove(); });
  document.getElementById('cookie-decline')?.addEventListener('click', () => { localStorage.setItem('waki_cookies', 'recusado'); banner.remove(); });
})();

// Formulário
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
    limparErros(); let ok = true;
    if (document.getElementById('nome').value.trim().length < 3) { showError('nome', 'Informe seu nome completo.'); ok = false; }
    const tel = document.getElementById('telefone').value.replace(/\D/g, ''); 
    if (tel.length < 10 || tel.length > 11) { showError('telefone', 'Telefone inválido.'); ok = false; }
    if (!document.getElementById('servico').value) { showError('servico', 'Escolha um serviço.'); ok = false; }
    
    const dataVal = document.getElementById('data').value; 
    if (!dataVal) { showError('data', 'Escolha uma data.'); ok = false; } 
    else { 
      const hoje = new Date(); hoje.setHours(0,0,0,0); 
      const d = new Date(dataVal + 'T00:00:00'); 
      if (d < hoje) { showError('data', 'A data não pode ser no passado.'); ok = false; } 
    }
    
    if (!document.getElementById('hora').value) { showError('hora', 'Escolha um horário.'); ok = false; }
    if (!document.getElementById('aceite').checked) { showError('aceite', 'Você precisa aceitar os termos.'); ok = false; }
    return ok;
  };

  const dataInput = document.getElementById('data');
  const horaInput = document.getElementById('hora');
  const botoesHorarios = document.getElementById('botoes-horarios');
  
  const hoje = new Date(); hoje.setHours(0,0,0,0); 
  dataInput.min = hoje.toISOString().split('T')[0];

  // --- NOVA FUNÇÃO: CRIA BOTÕES DE HORÁRIOS ---
  const preencherHorarios = (ocupados = []) => {
    botoesHorarios.innerHTML = ''; 
    horaInput.value = ''; // Limpa o horário selecionado anteriormente

    HORARIOS.forEach(h => {
      const btn = document.createElement('button');
      btn.type = 'button'; // Impede que o botão envie o formulário sem querer
      btn.className = 'btn-horario';
      btn.textContent = h;

      if (ocupados.includes(h)) {
        btn.disabled = true;
        btn.classList.add('ocupado');
        btn.title = 'Horário indisponível';
      } else {
        btn.onclick = () => {
          // Remove a seleção de todos
          document.querySelectorAll('.btn-horario').forEach(b => b.classList.remove('selected'));
          // Marca o botão clicado
          btn.classList.add('selected');
          // Salva o valor no campo oculto para o form enviar
          horaInput.value = h;
          // Remove erro se tiver
          showError('hora', '');
        };
      }
      botoesHorarios.appendChild(btn);
    });
  };

  const carregarHorarios = async () => {
    const data = dataInput.value;
    if (!data || !supabaseClient) { 
      botoesHorarios.innerHTML = '<p style="color: #a0a0a0; font-size: 0.9rem;">Selecione uma data para ver os horários.</p>';
      return; 
    }
    
    botoesHorarios.innerHTML = '<p style="color: #a0a0a0; font-size: 0.9rem;">Carregando horários...</p>';
    
    try {
      const { data: rows, error } = await supabaseClient.from('horarios_ocupados').select('hora').eq('data', data);
      if (error) throw error;
      const ocupados = (rows || []).map(r => (r.hora || '').slice(0, 5));
      preencherHorarios(ocupados);
    } catch (error) { 
      preencherHorarios([]); // Se der erro na busca, libera todos
    }
  };

  dataInput.addEventListener('change', carregarHorarios);

  // Máscara de Telefone
  const telInput = document.getElementById('telefone');
  telInput.addEventListener('input', () => {
    let v = telInput.value.replace(/\D/g,'').slice(0,11);
    if (v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2,7)}-${v.slice(7)}`;
    else if (v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
    telInput.value = v;
  });

  // Envio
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
      hora: horaInput.value // Pega o valor do botão que foi clicado
    };

    const { error } = await supabaseClient.from('agendamentos').insert([dados]);
    
    if (error) {
      console.error(error);
      if (error.code === '23505') { 
        alert('Ops! Esse horário acabou de ser ocupado. Escolha outro.'); 
        carregarHorarios(); 
      } else { 
        alert('Erro ao enviar: ' + error.message); 
      }
      btnSubmit.disabled = false; 
      btnSubmit.textContent = 'Confirmar agendamento'; 
      return;
    }

    // ===== SUCESSO =====
    await carregarHorarios();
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

  // Novo Agendamento
  document.getElementById('novo-agendamento')?.addEventListener('click', () => {
    form.reset(); 
    limparErros(); 
    botoesHorarios.innerHTML = '<p style="color: #a0a0a0; font-size: 0.9rem;">Selecione uma data para ver os horários.</p>';
    sucesso.hidden = true; 
    form.hidden = false; 
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}