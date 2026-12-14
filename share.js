// Gera o PDF no próprio aparelho (funciona offline) e abre o compartilhamento do sistema.
(() => {
  const W = 794, H = 1123, M = 30, ESCALA = 2;
  const NAVY = '#123b5d', INK = '#1b2836', LINHA = '#b8c6d4';

  const fonte = (ctx, px, negrito) => { ctx.font = (negrito ? '700 ' : '400 ') + px + 'px Arial, Helvetica, sans-serif'; };

  function carregar(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  // Quebra o texto em linhas que cabem na largura (a fonte já deve estar definida no ctx)
  function quebrar(ctx, texto, largura, larguraPrimeira) {
    const linhas = [];
    let max = larguraPrimeira || largura;
    const empurrar = l => { linhas.push(l); max = largura; };
    String(texto || '').split(/\r?\n/).forEach(paragrafo => {
      let atual = '';
      paragrafo.split(/\s+/).filter(Boolean).forEach(palavra => {
        const tentativa = atual ? atual + ' ' + palavra : palavra;
        if (ctx.measureText(tentativa).width <= max) { atual = tentativa; return; }
        if (atual) empurrar(atual);
        atual = '';
        for (const letra of palavra) { // palavra maior que a linha
          if (atual && ctx.measureText(atual + letra).width > max) { empurrar(atual); atual = ''; }
          atual += letra;
        }
      });
      empurrar(atual);
    });
    return linhas;
  }

  function retangulo(ctx, x, y, w, h, cor, espessura) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = espessura;
    ctx.strokeRect(x, y, w, h);
  }

  function escrever(ctx, texto, x, y, px, negrito, cor, alinhamento) {
    fonte(ctx, px, negrito);
    ctx.fillStyle = cor || INK;
    ctx.textAlign = alinhamento || 'left';
    ctx.fillText(texto, x, y);
    ctx.textAlign = 'left';
  }

  function contido(ctx, im, x, y, w, h) {
    if (!im) return;
    const s = Math.min(w / im.width, h / im.height);
    ctx.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
  }

  function novaPagina() {
    const c = document.createElement('canvas');
    c.width = W * ESCALA;
    c.height = H * ESCALA;
    const ctx = c.getContext('2d');
    ctx.scale(ESCALA, ESCALA);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    return { c, ctx };
  }

  function cabecalho(ctx, brasao, logo) {
    const largura = W - 2 * M;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(M, M, largura, 66);
    retangulo(ctx, M, M, largura, 66, NAVY, 1.5);
    contido(ctx, brasao, M + 10, M + 9, 72, 48);
    contido(ctx, logo, W - M - 82, M + 9, 72, 48);
    escrever(ctx, 'PREFEITURA MUNICIPAL DE CAJAMAR', W / 2, M + 22, 15, true, NAVY, 'center');
    escrever(ctx, 'SECRETARIA MUNICIPAL DE PROTEÇÃO E DEFESA CIVIL', W / 2, M + 37, 10, false, '#4a5d70', 'center');
    escrever(ctx, 'RELATÓRIO FOTOGRÁFICO', W / 2, M + 56, 15, true, NAVY, 'center');

    const data = (state.data || '').split('-').reverse().join('/');
    const equipe = state.equipe === 'Outro' ? (state.equipeOutro || 'Outro') : state.equipe;
    const linhas = [
      [['Relatório / RO:', state.numero], ['Data:', data]],
      [['Ocorrência:', [state.categoria, state.tipo].filter(Boolean).join('\n')], ['Equipe / VTR:', equipe]],
      [['Nome:', state.nome], ['RG/CPF:', state.rgcpf]],
      [['Telefone:', state.telefone], ['Bairro:', state.bairro]],
      [['Local:', state.local]]
    ];
    let y = M + 66;
    linhas.forEach(celulas => {
      const cw = largura / celulas.length;
      const prontas = celulas.map(([rotulo, valor]) => {
        fonte(ctx, 11, true);
        const lr = ctx.measureText(rotulo).width + 6;
        fonte(ctx, 11, false);
        return { rotulo, lr, texto: quebrar(ctx, valor, cw - 16 - lr) };
      });
      const h = Math.max(...prontas.map(p => p.texto.length)) * 14 + 10;
      prontas.forEach((p, i) => {
        const x = M + i * cw;
        retangulo(ctx, x, y, cw, h, LINHA, 1);
        escrever(ctx, p.rotulo, x + 8, y + 16, 11, true, NAVY);
        p.texto.forEach((t, n) => escrever(ctx, t, x + 8 + p.lr, y + 16 + n * 14, 11));
      });
      y += h;
    });
    retangulo(ctx, M, M + 66, largura, y - M - 66, NAVY, 1.5);
    return y;
  }

  function caixaRelato(ctx, y, linhas, h, titulo) {
    retangulo(ctx, M, y, W - 2 * M, h, LINHA, 1);
    escrever(ctx, titulo, M + 8, y + 14, 10, true, NAVY);
    linhas.forEach((l, i) => escrever(ctx, l, M + 8, y + 28 + i * 13, 10));
  }

  const RODAPE = H - M - 48;

  function rodape(ctx, n, total) {
    ctx.fillStyle = NAVY;
    ctx.fillRect(M, RODAPE + 6, W - 2 * M, 2);
    escrever(ctx, 'DEFESA CIVIL DE CAJAMAR • Atendimento 199', M, RODAPE + 21, 9, true, '#33475b');
    escrever(ctx, 'Responsável: ' + (state.responsavel || ''), W / 2 + 20, RODAPE + 21, 9, true, '#33475b', 'center');
    escrever(ctx, 'Página ' + n + '/' + total, W - M, RODAPE + 21, 9, true, '#33475b', 'right');
    escrever(ctx, 'Av. Tenente Marques, 3861 – CEP 07791-600 – Portais (Polvilho) – Cajamar/SP – Tel. (11) 4446-0199', W / 2, RODAPE + 35, 8, false, '#4a5d70', 'center');
    escrever(ctx, 'E-mail: defesacivil@cajamar.sp.gov.br', W / 2, RODAPE + 45, 8, false, '#4a5d70', 'center');
  }

  function fotos(ctx, y, pagina, imagens) {
    const w = (W - 2 * M - 6) / 2, h = (RODAPE - y - 6) / 2;
    for (let k = 0; k < 4; k++) {
      const slot = pagina * 4 + k;
      const x = M + (k % 2) * (w + 6), cy = y + Math.floor(k / 2) * (h + 6);
      retangulo(ctx, x, cy, w, h, NAVY, 1.5);
      const rotulo = 'Foto ' + (slot + 1) + ':';
      fonte(ctx, 10, true);
      const lr = ctx.measureText(rotulo).width + 6;
      fonte(ctx, 10, false);
      const legenda = quebrar(ctx, state.photos[slot]?.caption, w - 12, w - 12 - lr).slice(0, 8);
      const hl = Math.max(32, legenda.length * 12 + 10);
      contido(ctx, imagens[slot], x + 5, cy + 5, w - 10, h - hl - 10);
      ctx.fillStyle = '#cbd6e0';
      ctx.fillRect(x + 5, cy + h - hl - 2, w - 10, 1);
      escrever(ctx, rotulo, x + 6, cy + h - hl + 12, 10, true, NAVY);
      legenda.forEach((t, i) => escrever(ctx, t, x + 6 + (i ? 0 : lr), cy + h - hl + 12 + i * 12, 10));
    }
  }

  async function desenharPaginas() {
    const [brasao, logo] = await Promise.all([carregar(LOGO_MUNICIPIO), carregar(LOGO_DC)]);
    const totalFotos = Math.max(1, state.pages);
    const imagens = await Promise.all(Array.from({ length: totalFotos * 4 }, (_, i) => carregar(state.photos[i]?.src)));
    const paginas = [];

    let pg = novaPagina();
    let y = cabecalho(pg.ctx, brasao, logo) + 6;
    fonte(pg.ctx, 10, false);
    let relato = state.observacoes ? quebrar(pg.ctx, state.observacoes, W - 2 * M - 16) : [];
    const alturaRelato = n => Math.max(54, n * 13 + 24);
    const secao = (ctx, yy, n) => {
      escrever(ctx, 'REGISTRO FOTOGRÁFICO', M, yy + 14, 10, true, NAVY);
      escrever(ctx, 'PÁGINA ' + n + ' DE ' + totalFotos, W - M, yy + 14, 10, true, NAVY, 'right');
      return yy + 20;
    };

    let primeiraFotos = 0;
    // Relato curto: fica na página 1 junto com as fotos. Longo: ocupa o que precisar antes delas.
    if (RODAPE - (y + alturaRelato(relato.length) + 20) >= 420) {
      const h = alturaRelato(relato.length);
      caixaRelato(pg.ctx, y, relato, h, 'Relato:');
      fotos(pg.ctx, secao(pg.ctx, y + h, 1), 0, imagens);
      paginas.push(pg);
      primeiraFotos = 1;
    } else {
      let titulo = 'Relato:';
      for (;;) {
        const cabem = Math.floor((RODAPE - y - 24) / 13);
        const parte = relato.slice(0, cabem);
        relato = relato.slice(cabem);
        caixaRelato(pg.ctx, y, parte, alturaRelato(parte.length), titulo);
        paginas.push(pg);
        if (!relato.length) break;
        pg = novaPagina();
        y = M;
        titulo = 'Relato (continuação):';
      }
    }
    for (let p = primeiraFotos; p < totalFotos; p++) {
      const nova = novaPagina();
      fotos(nova.ctx, secao(nova.ctx, M, p + 1), p, imagens);
      paginas.push(nova);
    }
    paginas.forEach((p, i) => rodape(p.ctx, i + 1, paginas.length));
    return paginas.map(p => p.c);
  }

  // Monta um PDF A4 com uma imagem JPEG por página
  function montarPdf(canvases) {
    const codificador = new TextEncoder();
    const partes = [], posicoes = [];
    let tamanho = 0;
    const add = dado => {
      const bytes = typeof dado === 'string' ? codificador.encode(dado) : dado;
      partes.push(bytes);
      tamanho += bytes.length;
    };
    const objeto = (id, corpo, stream) => {
      posicoes[id] = tamanho;
      add(id + ' 0 obj\n' + corpo + '\n');
      if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
      add('endobj\n');
    };
    add('%PDF-1.4\n');
    objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
    objeto(2, '<< /Type /Pages /Count ' + canvases.length + ' /Kids [' + canvases.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>');
    canvases.forEach((c, i) => {
      const pagina = 3 + i * 3, conteudo = pagina + 1, imagem = pagina + 2;
      const jpg = Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.78).split(',')[1]), ch => ch.charCodeAt(0));
      const desenho = codificador.encode('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');
      objeto(pagina, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + imagem + ' 0 R >> >> /Contents ' + conteudo + ' 0 R >>');
      objeto(conteudo, '<< /Length ' + desenho.length + ' >>', desenho);
      objeto(imagem, '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
    });
    const xref = tamanho, total = 3 + canvases.length * 3;
    add('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (let id = 1; id < total; id++) add(String(posicoes[id]).padStart(10, '0') + ' 00000 n \n');
    add('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(partes, { type: 'application/pdf' });
  }

  async function gerarArquivoPdf() {
    const blob = montarPdf(await desenharPaginas());
    const ro = (state.numero || 'sem-numero').replace(/[^\w-]+/g, '-');
    return new File([blob], 'Relatorio_RO-' + ro + '_' + (state.data || '') + '.pdf', { type: 'application/pdf' });
  }

  function baixar(arquivo) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(arquivo);
    a.download = arquivo.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  let ocupado = false;
  async function compartilhar() {
    if (ocupado) return;
    ocupado = true;
    try {
      const arquivo = await gerarArquivoPdf();
      sendToSheet(arquivo); // planilha e pasta do Drive
      if (!navigator.canShare || !navigator.canShare({ files: [arquivo] })) {
        baixar(arquivo);
        alert('Este navegador não compartilha arquivos. O PDF foi baixado.');
        return;
      }
      try {
        await navigator.share({ files: [arquivo], title: 'Relatório Fotográfico' });
      } catch (e) {
        if (e.name === 'AbortError') return; // o usuário fechou a janela
        baixar(arquivo);
        alert('Não foi possível abrir o compartilhamento. O PDF foi baixado.');
      }
    } catch (e) {
      alert('Não foi possível gerar o PDF para compartilhar.');
    } finally {
      ocupado = false;
    }
  }

  async function baixarPdf() {
    if (ocupado) return;
    ocupado = true;
    try {
      const arquivo = await gerarArquivoPdf();
      sendToSheet(arquivo);
      baixar(arquivo);
    } catch (e) {
      alert('Não foi possível gerar o PDF. Use o botão Imprimir.');
    } finally {
      ocupado = false;
    }
  }

  // Imprimir e Salvar: manda a linha e o PDF, sem baixar nada
  async function registrar() {
    if (!navigator.onLine || !String(state.numero || '').trim()) return;
    try {
      await sendToSheet(await gerarArquivoPdf());
    } catch (e) {
      sendToSheet();
    }
  }

  window.registrar = registrar;
  window.baixarPdf = baixarPdf;
  window.gerarArquivoPdf = gerarArquivoPdf;
  document.querySelectorAll('[data-compartilhar]').forEach(b => b.addEventListener('click', compartilhar));
})();
