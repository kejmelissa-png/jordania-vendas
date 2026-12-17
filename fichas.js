/* Leitura das Fichas Cadastrais (cadastro de clientes) do sistema da Fortunato.
   Um PDF pode ter uma ou várias fichas; cada ficha começa na linha "NOME....:".
   Também lê .txt e .csv (colunas com os mesmos nomes da ficha). */
(function(g){
const CAMPOS=[['nome',/^NOME\b/],['razao',/^RAZAO SOCIAL/],['end',/^ENDERE[CÇ]O/],['bairro',/^BAIRRO/],['cidade',/^CIDADE/],['cep',/^CEP/],['uf',/^ESTADO/],
  ['tel',/^TELEFONE/],['cel',/^CELULAR/],['email',/^E-?MAIL/],['contato',/^CONTATO/],['doc',/^(C\.?P\.?F|C\.?N\.?P\.?J|CPF|CNPJ)/],['rg',/^(C\.?IDENTIDADE|INS\.?ESTADUAL)/],
  ['cadastro',/^CADASTRO/],['obs',/^OBSERVA[CÇ][AÃ]O/],['filiacao',/^FILIA[CÇ][AÃ]O/],['trab',/^LOCAL TRAB/],['aut',/^PESSOAS AUT/],['nasc',/^DATA NASC/]];
const semAcento=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const vazio=v=>!v||/^[\s./:-]*$/.test(v)||/^0+$/.test(v.replace(/\D/g,''))&&!/[A-Z]/i.test(v);
function parseFichas(linhas){
  const fichas=[];let f=null,ult=null;
  for(const bruta of linhas){
    const l=bruta.replace(/\s+$/,'');if(!l.trim())continue;
    const m=l.match(/^\s*([A-ZÇÃ.\- ]{2,}?)\s*\.*\s*:\s?(.*)$/i);
    const rot=m&&semAcento(m[1]).trim(),campo=rot&&CAMPOS.find(([,re])=>re.test(rot));
    if(campo){const[k]=campo,v=m[2].trim();
      if(k==='nome'){f={};fichas.push(f);}
      if(!f)continue;
      if(!vazio(v))f[k]=v;ult=k;continue;}
    // linha sem rótulo logo depois do telefone: é um segundo telefone
    if(f&&(ult==='tel'||ult==='cel')&&/^\s*[\d() -]{8,}$/.test(l))f[ult]=(f[ult]?f[ult]+' / ':'')+l.trim();
    else ult=null;
  }
  return fichas.filter(x=>x.nome||x.razao).map(limpar);
}
function data(v){const m=String(v||'').match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?`${m[3]}-${m[2]}-${m[1]}`:'';}
function limpar(x){
  const d=(x.doc||'').replace(/\D/g,'');
  return{nome:x.nome||'',razao:x.razao&&semAcento(x.razao)!==semAcento(x.nome)?x.razao:'',end:x.end||'',bairro:x.bairro||'',cidade:x.cidade||'',cep:x.cep||'',
    tel:x.cel||x.tel||(/^[\d() -]{10,}$/.test(x.contato||'')?x.contato:''),tel2:x.cel&&x.tel&&x.cel.replace(/\D/g,'')!==x.tel.replace(/\D/g,'')?x.tel:'',
    email:(x.email||'').toLowerCase(),contato:/^[\d() -]{10,}$/.test(x.contato||'')?'':(x.contato||''),
    doc:d&&!/^0+$/.test(d)?x.doc:'',nasc:data(x.nasc),cadastro:data(x.cadastro),obs:x.obs||''};
}
// CSV/planilha: primeira linha com os nomes das colunas (NOME;ENDERECO;...)
function parseCSV(txt){
  const sep=(txt.split('\n')[0].match(/;/g)||[]).length>=(txt.split('\n')[0].match(/,/g)||[]).length?';':',';
  const lin=txt.split(/\r?\n/).filter(l=>l.trim()).map(l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"'){q=!q;continue;}if(ch===sep&&!q){o.push(c);c='';}else c+=ch;}o.push(c);return o;});
  if(lin.length<2)return[];
  const cab=lin[0];
  return lin.slice(1).map(r=>parseFichas(cab.map((h,i)=>`${h}: ${r[i]||''}`))[0]).filter(Boolean);
}
async function linhasPDF(arrayBuffer,pdfjs){
  const doc=await pdfjs.getDocument({data:new Uint8Array(arrayBuffer)}).promise;let linhas=[];
  for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i);const tc=await pg.getTextContent();linhas=linhas.concat(g.NOTA.linhasDeItens(tc.items));}
  return linhas;
}
async function lerFichasPDF(arrayBuffer,pdfjs){return parseFichas(await linhasPDF(arrayBuffer,pdfjs));}
g.FICHAS={parseFichas,parseCSV,lerFichasPDF};
})(typeof window!=='undefined'?window:globalThis);
