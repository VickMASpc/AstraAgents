/**
 * AstraAgents — Interactive Scripts
 * Handles: Canvas Starfield, Interactive Pipeline Demo, WhatsApp Simulator, Copy-to-clipboard, Mobile Nav
 */

document.addEventListener('DOMContentLoaded', () => {
  initStarfield();
  initNavbar();
  initPipelineDemo();
  initWhatsAppSimulator();
  initCopyButtons();
});

/* ==========================================================================
   1. Dynamic Starfield Background Canvas
   ========================================================================== */
function initStarfield() {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const starsCount = 65;
  const stars = [];

  for (let i = 0; i < starsCount; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.5 + 0.5,
      alpha: Math.random() * 0.7 + 0.3,
      speed: Math.random() * 0.3 + 0.1,
      color: Math.random() > 0.5 ? '#38bdf8' : '#818cf8'
    });
  }

  function animate() {
    ctx.clearRect(0, 0, width, height);

    for (let star of stars) {
      star.y -= star.speed;
      if (star.y < 0) {
        star.y = height;
        star.x = Math.random() * width;
      }

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fillStyle = star.color;
      ctx.globalAlpha = star.alpha;
      ctx.fill();
    }

    requestAnimationFrame(animate);
  }

  animate();
}

/* ==========================================================================
   2. Navbar Scroll & Mobile Menu
   ========================================================================== */
function initNavbar() {
  const nav = document.getElementById('main-nav');
  const toggleBtn = document.getElementById('mobile-toggle');
  const navMenu = document.getElementById('nav-menu');
  const navLinks = document.querySelectorAll('.nav-link');

  window.addEventListener('scroll', () => {
    if (window.scrollY > 40) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  });

  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener('click', () => {
      navMenu.classList.toggle('show');
    });

    navLinks.forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('show');
      });
    });
  }
}

/* ==========================================================================
   3. Multi-Agent Code Review Pipeline Interactive Demo
   ========================================================================== */
function initPipelineDemo() {
  const tabButtons = document.querySelectorAll('.pipeline-output-tabs .tab-btn');
  const tabContents = document.querySelectorAll('.pipeline-tab-content');
  const stages = document.querySelectorAll('.pipeline-stage');
  const runBtn = document.getElementById('btn-run-pipeline');

  // Tab switcher
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTabId = btn.getAttribute('data-tab');
      activateTab(targetTabId);
    });
  });

  // Stage card click
  stages.forEach(stage => {
    stage.addEventListener('click', () => {
      const step = stage.getAttribute('data-step');
      let targetTabId = 'tab-input';
      if (step === '1') targetTabId = 'tab-tech';
      if (step === '2') targetTabId = 'tab-project';
      if (step === '3') targetTabId = 'tab-verbose';
      activateTab(targetTabId);
    });
  });

  function activateTab(tabId) {
    tabButtons.forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
    });
    tabContents.forEach(c => {
      c.classList.toggle('active', c.id === tabId);
    });

    // Update active stage indicator
    stages.forEach(s => s.classList.remove('active'));
    if (tabId === 'tab-tech') document.getElementById('stage-1')?.classList.add('active');
    if (tabId === 'tab-project') document.getElementById('stage-2')?.classList.add('active');
    if (tabId === 'tab-verbose') document.getElementById('stage-3')?.classList.add('active');
  }

  // Automated Animated Demo Execution
  if (runBtn) {
    runBtn.addEventListener('click', () => {
      runBtn.disabled = true;
      runBtn.innerHTML = `
        <span class="status-pulse" style="display:inline-block; margin-right:6px;"></span>
        <span>Analisando Pipeline...</span>
      `;

      // Step 0: Input
      activateTab('tab-input');

      // Step 1: Assistente Técnico
      setTimeout(() => {
        activateTab('tab-tech');
        showToast('🔍 Estágio 1/3: Assistente Técnico concluiu análise estática.');
      }, 900);

      // Step 2: Assistente de Projeto
      setTimeout(() => {
        activateTab('tab-project');
        showToast('📐 Estágio 2/3: Assistente de Projeto validou integridade e impacto.');
      }, 1900);

      // Step 3: Assistente Verbose
      setTimeout(() => {
        activateTab('tab-verbose');
        showToast('📋 Estágio 3/3: Relatório Final sintetizado com sucesso!');
        runBtn.disabled = false;
        runBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>Executar Pipeline Novamente</span>
        `;
      }, 2900);
    });
  }
}

/* ==========================================================================
   4. WhatsApp Chat Simulator
   ========================================================================== */
function initWhatsAppSimulator() {
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatStream = document.getElementById('chat-stream');
  const personaButtons = document.querySelectorAll('.persona-item');
  const quickCmdButtons = document.querySelectorAll('.quick-cmd-btn');
  const clearBtn = document.getElementById('btn-clear-chat');

  const waAvatar = document.getElementById('active-wa-avatar');
  const waTitle = document.getElementById('active-wa-title');

  let currentPersona = 'tech'; // 'tech', 'support', 'research'

  const personasData = {
    tech: {
      name: 'Sênior Tech Reviewer',
      avatar: '🛠️',
      role: 'Code review & Arquitetura TypeScript'
    },
    support: {
      name: 'Suporte Comercial VIP',
      avatar: '💼',
      role: 'Atendimento & Qualificação de Leads'
    },
    research: {
      name: 'Analista Deep Research',
      avatar: '🔍',
      role: 'Pesquisa Web e Análise de Fontes'
    }
  };

  // Switch persona
  personaButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      personaButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      currentPersona = btn.getAttribute('data-persona');
      const p = personasData[currentPersona];
      if (p) {
        waAvatar.textContent = p.avatar;
        waTitle.textContent = `AstraAgents (${p.name})`;
        addBotMessage(`Switched context to **${p.name}** (${p.role}). Como posso ser útil agora?`);
      }
    });
  });

  // Quick Command Buttons
  quickCmdButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const cmd = btn.getAttribute('data-cmd');
      if (cmd) {
        chatInput.value = cmd;
        handleSendMessage(cmd);
      }
    });
  });

  // Submit message
  if (chatForm) {
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      handleSendMessage(text);
      chatInput.value = '';
    });
  }

  // Clear Chat
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      chatStream.innerHTML = '';
      addBotMessage(`Conversa reiniciada. Teste comandos como <code>!persona list</code> ou mande uma pergunta!`);
    });
  }

  function handleSendMessage(text) {
    addUserMessage(text);
    showTypingIndicator();

    setTimeout(() => {
      removeTypingIndicator();
      generateBotResponse(text);
    }, 850);
  }

  function addUserMessage(text) {
    const time = getCurrentTime();
    const bubble = document.createElement('div');
    bubble.className = 'wa-bubble outgoing';
    bubble.innerHTML = `
      <div class="bubble-text">${escapeHtml(text)}</div>
      <div class="bubble-time">${time}</div>
    `;
    chatStream.appendChild(bubble);
    scrollChatBottom();
  }

  function addBotMessage(htmlText) {
    const time = getCurrentTime();
    const bubble = document.createElement('div');
    bubble.className = 'wa-bubble incoming';
    bubble.innerHTML = `
      <div class="bubble-sender">🤖 AstraAgents [${personasData[currentPersona].avatar} ${personasData[currentPersona].name}]</div>
      <div class="bubble-text">${htmlText}</div>
      <div class="bubble-time">${time}</div>
    `;
    chatStream.appendChild(bubble);
    scrollChatBottom();
  }

  function showTypingIndicator() {
    const typing = document.createElement('div');
    typing.id = 'wa-typing';
    typing.className = 'wa-bubble incoming';
    typing.innerHTML = `
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    `;
    chatStream.appendChild(typing);
    scrollChatBottom();
  }

  function removeTypingIndicator() {
    const typing = document.getElementById('wa-typing');
    if (typing) typing.remove();
  }

  function scrollChatBottom() {
    chatStream.scrollTop = chatStream.scrollHeight;
  }

  function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Simulated AI Logic based on current persona & commands
  function generateBotResponse(input) {
    const lower = input.toLowerCase().trim();

    if (lower.startsWith('!persona list')) {
      addBotMessage(`
        <strong>📋 Personas Ativas no SQLite Local:</strong><br/>
        1. <code>senior-tech</code> — Sênior Tech Reviewer (TypeScript & Codebase)<br/>
        2. <code>suporte-vip</code> — Atendimento Comercial Especializado<br/>
        3. <code>deep-research</code> — Analista de Fontes & Tendências<br/>
        <br/>💡 Use <code>!talk &lt;nome&gt; &lt;mensagem&gt;</code> para falar diretamente.
      `);
      return;
    }

    if (lower.startsWith('!persona create ai')) {
      const desc = input.substring('!persona create ai'.length).trim();
      addBotMessage(`
        ✨ <strong>Rascunho de Persona Gerado por IA:</strong><br/>
        • <strong>Alvo:</strong> "${desc || 'Arquiteto de Microsserviços'}"<br/>
        • <strong>Instrução:</strong> Analisar gargalos, propor padrões resilientes e guiar o time.<br/>
        • <strong>Tom:</strong> Pragmático e direto.<br/>
        • <strong>Token de Confirmação:</strong> <code>#9X4B1</code><br/><br/>
        Para salvar no SQLite, digite: <code>!confirm #9X4B1</code>
      `);
      return;
    }

    if (lower.startsWith('!confirm')) {
      addBotMessage(`✅ <strong>Persona ativada e salva com sucesso!</strong> Seu histórico e contexto estão totalmente isolados no banco de dados local.`);
      return;
    }

    if (lower.startsWith('!chat new')) {
      const topic = input.substring(9).trim() || 'Sessão Dedicada';
      addBotMessage(`📂 <strong>Novo Tópico Iniciado:</strong> "<em>${topic}</em>". Todas as próximas mensagens estarão vinculadas a este contexto isolado.`);
      return;
    }

    if (lower.startsWith('!research')) {
      const query = input.substring(9).trim() || 'Novas features TypeScript';
      addBotMessage(`
        🔎 <strong>Deep Research: "${query}"</strong><br/>
        Compilando fontes recentes e artigos técnicos...<br/>
        1. [TC39 Proposals] Novidades em decorators e pattern matching.<br/>
        2. [TypeScript 5.x] Melhorias drásticas em inferência de tipos e performance de compilação.<br/>
        <em>Fontes indexadas e salvas na memória local.</em>
      `);
      return;
    }

    if (lower.startsWith('!talk') || lower.includes('pr #42') || lower.includes('review') || lower.includes('codigo') || lower.includes('code')) {
      addBotMessage(`
        🚀 <strong>Pipeline Triplo Disparado:</strong><br/>
        1. <strong>Técnico:</strong> Detectada query SQL crua sem sanitização em <code>PaymentProcessor.ts</code>.<br/>
        2. <strong>Projeto:</strong> Risco de descompasso com <code>OrderRepository</code> e falta de evento Kafka.<br/>
        3. <strong>Recomendação Verbose:</strong> Migrar para Drizzle ORM + envelopar em <code>db.transaction()</code>.
      `);
      return;
    }

    // Default persona-based responses
    if (currentPersona === 'tech') {
      addBotMessage(`Entendido. Sob a perspectiva de arquitetura e TypeScript: analisei os parâmetros e recomendo modularizar esta regra mantendo tipagem estrita e testes unitários com Vitest.`);
    } else if (currentPersona === 'support') {
      addBotMessage(`Olá! Agradeço pelo contato. Nossos planos empresariais incluem instâncias dedicadas, backup automatizado de SQLite e suporte 24/7. Como posso avançar no seu atendimento?`);
    } else {
      addBotMessage(`Analisando os dados e cruzando referências... Encontrei 4 evidências correlacionadas com alta precisão.`);
    }
  }
}

/* ==========================================================================
   5. Copy to Clipboard & Toast Notifications
   ========================================================================== */
function initCopyButtons() {
  const copyButtons = document.querySelectorAll('.copy-btn');

  copyButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const textToCopy = btn.getAttribute('data-copy');
      if (!textToCopy) return;

      navigator.clipboard.writeText(textToCopy).then(() => {
        showToast(`Comando copiado: "${textToCopy}"`);
      }).catch(() => {
        showToast(`Copiado: ${textToCopy}`);
      });
    });
  });
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 2800);
}
