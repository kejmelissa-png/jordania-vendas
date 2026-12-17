/* Leitura das notas (Documento Auxiliar de Venda) do sistema da Fortunato.
   Funciona com o PDF gerado pelo sistema (texto selecionável). */
(function(g){
const num=s=>parseFloat(String(s).replace(/\./g,'').replace(',','.'))||0;
const qtd=s=>parseFloat(String(s).replace(',','.'))||0;   // "2.000" = 2
function linhasDeItens(items){
  // monta linhas de texto respeitando as colunas (fonte monoespaçada)
  const vis=items.filter(i=>i.str&&i.str.trim());
  const cw=(()=>{const xs=vis.filter(i=>i.str.length>5).map(i=>i.width/i.str.length).sort((a,b)=>a-b);return xs.length?xs[Math.floor(xs.length/2)]:5.5;})();
  const rows=new Map();
  vis.forEach(i=>{const y=Math.round(i.transform[5]);let k=[...rows.keys()].find(r=>Math.abs(r-y)<=2);if(k===undefined){k=y;rows.set(k,[]);}rows.get(k).push(i);});
  return [...rows.entries()].sort((a,b)=>b[0]-a[0]).map(([,its])=>{let s='';its.sort((a,b)=>a.transform[4]-b.transform[4]).forEach(i=>{const col=Math.round(i.transform[4]/cw);if(s.length<col)s+=' '.repeat(col-s.length);else if(s.length&&!s.endsWith(' '))s+=' ';s+=i.str;});return s.replace(/\s+$/,'');});
}
function parseNota(linhas){
  const t=linhas.join('\n'),n={itens:[],cliente:{}};
  let m;
  if(!/DOCUMENTO AUXILIAR DE VENDA/i.test(t))n.aviso='Não parece uma nota do sistema da Fortunato.';
  if(m=t.match(/PEDIDO\.*:\s*([A-Z]?\d+)/i))n.pedido=m[1];
  if(m=t.match(/DATA:\s*(\d{2})\/(\d{2})\/(\d{4})/))n.data=`${m[3]}-${m[2]}-${m[1]}`;
  if(m=t.match(/CLIENTE\.*:\s*(.+?)\s+-\s+(\d+)/))n.cliente.nome=m[1].trim(),n.cliente.cod=m[2];
  if(m=t.match(/CNPJ\/CPF:\s*([\d./-]+)/))n.cliente.doc=m[1];
  if(m=t.match(/FONE:\s*([\d() -]{8,})/))n.cliente.tel=m[1].trim();
  if(m=t.match(/ENDERECO\.*:\s*(.+?)(?:\s{2,}|$)/m))n.cliente.end=m[1].trim();
  if(m=t.match(/ENDERECO[^\n]*\n\s*:\s*(.+?)\s+-\s+([^-\n]+?)(?:\s+-|\s{2,}|$)/m))n.cliente.bairro=m[1].trim(),n.cliente.cidade=m[2].trim();
  const vistos=new Set();
  for(const l of linhas){
    const r=l.trim().match(/^(\S+)\s+(\d+[.,]\d{3})\s+(.+?)\s+(?:[A-Z]{1,3}\s+)?(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2})$/);
    if(!r)continue;
    const it={cod:r[1],q:qtd(r[2]),n:r[3].trim(),p:num(r[4]),t:num(r[5])};
    const key=JSON.stringify(it);
    n.itens.push(it);
  }
  if(m=t.match(/VALOR TOTAL\.*:\s*([\d.]+,\d{2})/))n.total=num(m[1]);
  if(m=t.match(/DESCONTO VALOR\.*:\s*([\d.]+,\d{2})/))n.desconto=num(m[1]);
  if(m=t.match(/VALOR A PAGAR\.*:\s*([\d.]+,\d{2})/))n.apagar=num(m[1]);
  const pg=[];for(const l of linhas){const r=l.trim().match(/^([A-ZÇÃÉ\/ .]{3,30}?)\s*:\s*([\d.]+,\d{2})$/);if(r&&!/VALOR|DESCONTO|TOTAL/.test(r[1]))pg.push({forma:r[1].trim(),valor:num(r[2])});}
  n.pagtos=pg;
  n.somaItens=Math.round(n.itens.reduce((s,i)=>s+i.t,0)*100)/100;
  n.qtdItens=n.itens.reduce((s,i)=>s+i.q,0);
  return n;
}
async function lerNotaPDF(arrayBuffer,pdfjs){
  const doc=await pdfjs.getDocument({data:new Uint8Array(arrayBuffer)}).promise;let linhas=[];
  for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i);const tc=await pg.getTextContent();linhas=linhas.concat(linhasDeItens(tc.items));}
  return parseNota(linhas);
}
// Abre um .zip (como os que mandamos com os pedidos da semana) e devolve os arquivos de dentro.
// Usa o DecompressionStream do próprio navegador (Chrome, Edge, Safari/iPhone 16.4+), sem biblioteca.
async function lerZip(buf){
  const u=new Uint8Array(buf),dv=new DataView(u.buffer,u.byteOffset,u.byteLength);let e=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break;}
  if(e<0)throw new Error('Não é um arquivo .zip');
  const tot=dv.getUint16(e+10,true),out=[];let p=dv.getUint32(e+16,true);
  for(let k=0;k<tot&&dv.getUint32(p,true)===0x02014b50;k++){
    const flags=dv.getUint16(p+8,true),met=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
    if(name.endsWith('/')||(flags&1))continue;   // pasta ou arquivo com senha
    const ini=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true),dados=u.slice(ini,ini+csize);
    if(met===0)out.push({name,buf:dados.buffer});
    else if(met===8)out.push({name,buf:await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()});
  }
  return out;
}
g.NOTA={parseNota,linhasDeItens,lerNotaPDF,lerZip};
})(typeof window!=='undefined'?window:globalThis);
