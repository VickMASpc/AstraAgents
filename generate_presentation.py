import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

def create_structured_presentation():
    prs = Presentation()
    # 16:9 widescreen layout
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank_layout = prs.slide_layouts[6]

    # Paleta de Cores Moderna / Astra Tech
    DARK_BG = RGBColor(15, 23, 42)      # Slate 900
    CARD_BG = RGBColor(30, 41, 59)      # Slate 800
    CARD_BORDER = RGBColor(51, 65, 85)  # Slate 700
    PRIMARY = RGBColor(56, 189, 248)    # Sky 400
    SECONDARY = RGBColor(129, 140, 248) # Indigo 400
    ACCENT = RGBColor(52, 211, 153)     # Emerald 400
    WARNING = RGBColor(251, 146, 60)    # Orange 400
    TEXT_LIGHT = RGBColor(248, 250, 252)# Slate 50
    TEXT_MUTED = RGBColor(148, 163, 184)# Slate 400

    def set_slide_background(slide, color=DARK_BG):
        background = slide.background
        fill = background.fill
        fill.solid()
        fill.fore_color.rgb = color

    def add_header(slide, title_text, category_text="ASTRAAGENTS"):
        cat_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.45), Inches(11.7), Inches(0.35))
        tf_cat = cat_box.text_frame
        tf_cat.word_wrap = True
        p_cat = tf_cat.paragraphs[0]
        p_cat.text = category_text.upper()
        p_cat.font.size = Pt(11)
        p_cat.font.bold = True
        p_cat.font.color.rgb = PRIMARY
        p_cat.font.name = "Segoe UI"

        title_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.8), Inches(11.7), Inches(0.75))
        tf_title = title_box.text_frame
        tf_title.word_wrap = True
        p_title = tf_title.paragraphs[0]
        p_title.text = title_text
        p_title.font.size = Pt(26)
        p_title.font.bold = True
        p_title.font.color.rgb = TEXT_LIGHT
        p_title.font.name = "Segoe UI"

    # =============================================================
    # SLIDE 1: CAPA & NOME E DESCRIÇÃO
    # =============================================================
    slide1 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide1, DARK_BG)

    cover_card = slide1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.2), Inches(1.1), Inches(10.933), Inches(5.3))
    cover_card.fill.solid()
    cover_card.fill.fore_color.rgb = CARD_BG
    cover_card.line.color.rgb = CARD_BORDER
    cover_card.line.width = Pt(1.5)

    tag_box = slide1.shapes.add_textbox(Inches(1.8), Inches(1.6), Inches(9.7), Inches(0.4))
    tf_tag = tag_box.text_frame
    p_tag = tf_tag.paragraphs[0]
    p_tag.text = "PROJETO & VISÃO GERAL"
    p_tag.font.size = Pt(12)
    p_tag.font.bold = True
    p_tag.font.color.rgb = PRIMARY
    p_tag.font.name = "Segoe UI"

    t_box = slide1.shapes.add_textbox(Inches(1.8), Inches(2.1), Inches(9.7), Inches(1.3))
    tf_t = t_box.text_frame
    p_t = tf_t.paragraphs[0]
    p_t.text = "AstraAgents 🚀"
    p_t.font.size = Pt(46)
    p_t.font.bold = True
    p_t.font.color.rgb = TEXT_LIGHT
    p_t.font.name = "Segoe UI"

    desc_box = slide1.shapes.add_textbox(Inches(1.8), Inches(3.5), Inches(9.7), Inches(1.6))
    tf_desc = desc_box.text_frame
    tf_desc.word_wrap = True
    p_d1 = tf_desc.paragraphs[0]
    p_d1.text = "Descrição:"
    p_d1.font.size = Pt(16)
    p_d1.font.bold = True
    p_d1.font.color.rgb = SECONDARY
    p_d1.font.name = "Segoe UI"
    p_d1.space_after = Pt(4)

    p_d2 = tf_desc.add_paragraph()
    p_d2.text = "Plataforma e bot autônomo para WhatsApp focado em múltiplos agentes e personas de IA personalizadas. Oferece conversas com contextos isolados por persona, memória inteligente segura, pesquisa profunda na web e análise estática de repositórios/códigos."
    p_d2.font.size = Pt(15)
    p_d2.font.color.rgb = TEXT_LIGHT
    p_d2.font.name = "Segoe UI"
    p_d2.line_spacing = 1.3

    ft_box = slide1.shapes.add_textbox(Inches(1.8), Inches(5.4), Inches(9.7), Inches(0.5))
    tf_ft = ft_box.text_frame
    p_ft = tf_ft.paragraphs[0]
    p_ft.text = "Local Server • Node.js / TypeScript • Baileys • Google AI Studio (Gemini) • SQLite"
    p_ft.font.size = Pt(13)
    p_ft.font.bold = True
    p_ft.font.color.rgb = ACCENT
    p_ft.font.name = "Segoe UI"

    # =============================================================
    # SLIDE 2: PROBLEMA QUE RESOLVE
    # =============================================================
    slide2 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide2, DARK_BG)
    add_header(slide2, "Problema que Resolve", "DESAFIOS ATUAIS & SOLUÇÕES")

    problems = [
        ("❌ Bots Genéricos & Mistura de Contexto", 
         "A maioria dos bots de WhatsApp possui uma única personalidade fixa e mistura todas as conversas em uma única linha do tempo confusa.\n\n"
         "✅ Solução AstraAgents: Personas especializadas e ilimitadas com múltiplos tópicos de chat isolados por agente."),
        
        ("❌ Riscos de Privacidade & Vazamento de Dados", 
         "Soluções em nuvem costumam armazenar números pessoais e históricos sem anonimização.\n\n"
         "✅ Solução AstraAgents: Hash anônimo de identificadores (JIDs), logs limpos sem chaves de API e armazenamento 100% sob controle local."),
        
        ("❌ Dependência de Infraestrutura Complexa", 
         "Plataformas tradicionais exigem bancos corporativos caros e arquiteturas pesadas.\n\n"
         "✅ Solução AstraAgents: Roda como Local Server leve (Node.js + SQLite), sem custos extras de servidores dedicados.")
    ]

    for i, (title, desc) in enumerate(problems):
        left = Inches(0.8 + i * 4.0)
        top = Inches(1.8)
        width = Inches(3.7)
        height = Inches(4.8)

        card = slide2.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = CARD_BORDER

        tb = slide2.shapes.add_textbox(left + Inches(0.2), top + Inches(0.25), width - Inches(0.4), height - Inches(0.5))
        tf = tb.text_frame
        tf.word_wrap = True

        p1 = tf.paragraphs[0]
        p1.text = title
        p1.font.size = Pt(16)
        p1.font.bold = True
        p1.font.color.rgb = WARNING if i==0 else (PRIMARY if i==1 else ACCENT)
        p1.font.name = "Segoe UI"
        p1.space_after = Pt(12)

        p2 = tf.add_paragraph()
        p2.text = desc
        p2.font.size = Pt(13)
        p2.font.color.rgb = TEXT_LIGHT
        p2.font.name = "Segoe UI"
        p2.line_spacing = 1.3

    # =============================================================
    # SLIDE 3: PÚBLICO ALVO
    # =============================================================
    slide3 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide3, DARK_BG)
    add_header(slide3, "Público Alvo", "PARA QUEM É DESTINADO?")

    audiences = [
        ("👨‍💻 Desenvolvedores & Engenheiros", 
         "Profissionais que precisam de análise estática de repositórios do GitHub, revisão de código e auxílio em refatorações diretamente pelo WhatsApp."),
        
        ("📊 Pesquisadores & Analistas", 
         "Pessoas que demandam pesquisas aprofundadas na web (Deep Research) com fontes confiáveis, resumos rápidos e personas focadas em síntese de dados."),
        
        ("🏢 Pequenas Empresas & Equipes Ágeis", 
         "Times que buscam agentes customizados para suporte interno, automação de processos e assistência sem expor dados confidenciais a terceiros."),
        
        ("🔒 Usuários com Foco em Privacidade", 
         "Usuários e entusiastas de IA que preferem hospedar seu próprio servidor local (Self-Hosted), mantendo o banco de dados e as mensagens em seu ambiente.")
    ]

    for i, (title, desc) in enumerate(audiences):
        row = i // 2
        col = i % 2
        left = Inches(0.8 + col * 5.9)
        top = Inches(1.8 + row * 2.5)
        width = Inches(5.6)
        height = Inches(2.2)

        card = slide3.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = CARD_BORDER

        tb = slide3.shapes.add_textbox(left + Inches(0.25), top + Inches(0.2), width - Inches(0.5), height - Inches(0.4))
        tf = tb.text_frame
        tf.word_wrap = True

        p1 = tf.paragraphs[0]
        p1.text = title
        p1.font.size = Pt(16)
        p1.font.bold = True
        p1.font.color.rgb = SECONDARY
        p1.font.name = "Segoe UI"
        p1.space_after = Pt(6)

        p2 = tf.add_paragraph()
        p2.text = desc
        p2.font.size = Pt(13)
        p2.font.color.rgb = TEXT_LIGHT
        p2.font.name = "Segoe UI"
        p2.line_spacing = 1.25

    # =============================================================
    # SLIDE 4: FUNCIONAMENTO (LOCAL SERVER)
    # =============================================================
    slide4 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide4, DARK_BG)
    add_header(slide4, "Funcionamento: Arquitetura Local Server", "COMO OPERA")

    steps_server = [
        ("1. Inicialização Local", "O bot é executado na máquina ou container (`npm run dev` ou Docker Compose), levantando o servidor Node.js e abrindo a conexão local com SQLite."),
        ("2. Conexão WhatsApp", "Estabelece um túnel seguro diretamente com o protocolo WhatsApp via Baileys através de escaneamento de QR Code ou Código de Pareamento de 8 dígitos."),
        ("3. Processamento de Mensagens", "Recebe os comandos (`!persona`, `!talk`, `!chat`), carrega as personas e o histórico isolado do banco SQLite local."),
        ("4. Consulta de IA & Segurança", "Comunica com a Google AI API para gerar respostas e executar pesquisas/análises estáticas de código sem jamais rodar código desconhecido na máquina.")
    ]

    for i, (st, sd) in enumerate(steps_server):
        left = Inches(0.8 + i * 2.95)
        top = Inches(1.8)
        width = Inches(2.8)
        height = Inches(4.8)

        card = slide4.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = CARD_BORDER

        tb = slide4.shapes.add_textbox(left + Inches(0.2), top + Inches(0.25), width - Inches(0.4), height - Inches(0.5))
        tf = tb.text_frame
        tf.word_wrap = True

        p1 = tf.paragraphs[0]
        p1.text = st
        p1.font.size = Pt(16)
        p1.font.bold = True
        p1.font.color.rgb = PRIMARY
        p1.font.name = "Segoe UI"
        p1.space_after = Pt(12)

        p2 = tf.add_paragraph()
        p2.text = sd
        p2.font.size = Pt(13)
        p2.font.color.rgb = TEXT_LIGHT
        p2.font.name = "Segoe UI"
        p2.line_spacing = 1.3

    # =============================================================
    # SLIDE 5: LINGUAGEM, STACK & TECNOLOGIAS
    # =============================================================
    slide5 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide5, DARK_BG)
    add_header(slide5, "Linguagens & Stack Tecnológica", "STACK DO DESENVOLVIMENTO")

    stack_cards = [
        ("💻 TypeScript & JavaScript", 
         "• Linguagem principal do projeto.\n"
         "• Tipagem estática robusta, alta manutenibilidade e escalabilidade do código.\n"
         "• Executado no ambiente Node.js 20+ com npm 10+."),
        
        ("🗄️ SQLite", 
         "• Banco de dados relacional embutido e veloz.\n"
         "• Não requer configuração de servidores de banco externos.\n"
         "• Migrações automatizadas (`npm run db:migrate`)."),
        
        ("🐳 Docker & Compose", 
         "• Facilidade de empacotamento e deploy.\n"
         "• Isolamento total do processo e persistência de volume para banco e credenciais.\n"
         "• Multiplataforma (Linux, Windows, macOS e Cloud).")
    ]

    for i, (title, desc) in enumerate(stack_cards):
        left = Inches(0.8 + i * 4.0)
        top = Inches(1.8)
        width = Inches(3.7)
        height = Inches(4.8)

        card = slide5.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = CARD_BORDER

        tb = slide5.shapes.add_textbox(left + Inches(0.2), top + Inches(0.25), width - Inches(0.4), height - Inches(0.5))
        tf = tb.text_frame
        tf.word_wrap = True

        p1 = tf.paragraphs[0]
        p1.text = title
        p1.font.size = Pt(17)
        p1.font.bold = True
        p1.font.color.rgb = ACCENT
        p1.font.name = "Segoe UI"
        p1.space_after = Pt(14)

        p2 = tf.add_paragraph()
        p2.text = desc
        p2.font.size = Pt(13.5)
        p2.font.color.rgb = TEXT_LIGHT
        p2.font.name = "Segoe UI"
        p2.line_spacing = 1.3

    # =============================================================
    # SLIDE 6: APIS & INTEGRAÇÕES
    # =============================================================
    slide6 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide6, DARK_BG)
    add_header(slide6, "APIs & Integrações do Sistema", "SERVIÇOS EXTERNOS")

    apis = [
        ("🧠 Google AI API (Gemini / Gemma)", 
         "• Integração via Google AI Studio (`GOOGLE_AI_API_KEY`).\n"
         "• Responsável pelo raciocínio avançado, criação automática de personas e geração de respostas com contexto.\n"
         "• Suporte a modelos de alta capacidade e velocidade (Gemini 2.5 / Gemma)."),
        
        ("📱 Baileys (WhatsApp Socket API)", 
         "• Biblioteca open-source para conexão direta de sockets com o WhatsApp Web.\n"
         "• Suporta autenticação segura via QR Code ou Código de Pareamento telefônico.\n"
         "• Envio e recebimento em tempo real de mensagens individuais e em grupos."),
        
        ("🌐 Web & GitHub APIs / Feed Estático", 
         "• Ferramenta integrada para realização de buscas na web e Deep Research com fontes citadas.\n"
         "• Inspeção de repositórios públicos do GitHub através de requisições de análise estática."),
        
        ("🔒 Protocolo de Segurança Local", 
         "• Camada de anonimização criptográfica para proteger dados antes da persistência local e logs.")
    ]

    for i, (title, desc) in enumerate(apis):
        row = i // 2
        col = i % 2
        left = Inches(0.8 + col * 5.9)
        top = Inches(1.8 + row * 2.5)
        width = Inches(5.6)
        height = Inches(2.2)

        card = slide6.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = CARD_BORDER

        tb = slide6.shapes.add_textbox(left + Inches(0.25), top + Inches(0.2), width - Inches(0.5), height - Inches(0.4))
        tf = tb.text_frame
        tf.word_wrap = True

        p1 = tf.paragraphs[0]
        p1.text = title
        p1.font.size = Pt(16)
        p1.font.bold = True
        p1.font.color.rgb = PRIMARY
        p1.font.name = "Segoe UI"
        p1.space_after = Pt(6)

        p2 = tf.add_paragraph()
        p2.text = desc
        p2.font.size = Pt(12.5)
        p2.font.color.rgb = TEXT_LIGHT
        p2.font.name = "Segoe UI"
        p2.line_spacing = 1.2

    # =============================================================
    # SLIDE 7: RESUMO EXECUTIVO
    # =============================================================
    slide7 = prs.slides.add_slide(blank_layout)
    set_slide_background(slide7, DARK_BG)
    add_header(slide7, "Resumo Executivo do Projeto", "CONCLUSÃO")

    card_sum = slide7.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1.2), Inches(1.8), Inches(10.933), Inches(4.8))
    card_sum.fill.solid()
    card_sum.fill.fore_color.rgb = CARD_BG
    card_sum.line.color.rgb = CARD_BORDER

    tb_s = slide7.shapes.add_textbox(Inches(1.6), Inches(2.1), Inches(10.1), Inches(4.2))
    tf_s = tb_s.text_frame
    tf_s.word_wrap = True

    summary_items = [
        ("📌 Nome:", "AstraAgents 🚀"),
        ("📝 Descrição:", "Bot autônomo multi-agentes para WhatsApp com personas customizadas e isolamento de chat."),
        ("🎯 Problema:", "Falta de especialização e personalização nos bots tradicionais e riscos de privacidade."),
        ("👥 Público Alvo:", "Desenvolvedores, analistas, pesquisadores e equipes que necessitam de IA segura no WhatsApp."),
        ("💻 Funcionamento:", "Local Server (Node.js + Baileys + SQLite), sem necessidade de serviços de terceiros para persistência."),
        ("⚙️ Linguagens & Stack:", "TypeScript, JavaScript (Node.js 20+), SQLite e Docker Compose."),
        ("🔌 APIs:", "Google AI API (Gemini / Gemma), Baileys WhatsApp API e mecanismos de Web/GitHub Research.")
    ]

    for label, val in summary_items:
        p = tf_s.add_paragraph() if tf_s.paragraphs[0].text else tf_s.paragraphs[0]
        p.text = f"{label} {val}"
        p.font.size = Pt(14)
        p.font.color.rgb = TEXT_LIGHT
        p.font.name = "Segoe UI"
        p.space_after = Pt(8)

    output_path = "AstraAgents_Apresentacao.pptx"
    prs.save(output_path)
    print(f"Apresentação gerada e salva com sucesso em: {output_path}")

if __name__ == "__main__":
    create_structured_presentation()
